import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useContext,
} from "react";
import { AuthContext } from "../App";
import { api } from "../services/api";
import { deriveKeyFromPassword, decryptMetadata } from "../services/crypto";

import ItemGrid from "../components/ItemGrid";
import Breadcrumbs from "../components/Breadcrumbs";
import UploadModal from "../components/UploadModal";
import FileViewerModal from "../components/FileViewerModal";
import AIChatPanel from "../components/AIChatPanel"; // 🔹 new

// --- helper for text chunking ---
function chunkText(text, size, overlap) {
  const chunks = [];
  let i = 0;
  while (i < text.length) {
    chunks.push(text.slice(i, i + size));
    i += size - overlap;
  }
  return chunks;
}

// --- stub for PDF extraction (replace with pdfjs / pdf-parse) ---
async function extractTextFromPdf(blob) {
  // for now just convert blob -> text
  return await blob.text();
}

const DashboardPage = () => {
  const { user, setIsAuthenticated, setUser } = useContext(AuthContext);

  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [encryptionKey, setEncryptionKey] = useState(null);

  const [isUploadModalOpen, setUploadModalOpen] = useState(false);
  const [isAIChatOpen, setAIChatOpen] = useState(false); // 🔹 AI chat toggle
  const [selectedFile, setSelectedFile] = useState(null);

  const [currentFolderId, setCurrentFolderId] = useState("root");
  const [path, setPath] = useState([{ id: "root", name: "My Drive" }]);

  const hasAskedPassword = useRef(false);

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    setEncryptionKey(null);
    setIsAuthenticated(false);
    setUser(null);
  };

  const fetchItems = useCallback(async (key, folderId) => {
    if (!key) return;
    setIsLoading(true);
    setError("");

    try {
      const response = await api.get(`/items?folder_id=${folderId}`);
      const decryptedItems = await Promise.all(
        response.data.map(async (item) => {
          if (item.type === "file") {
            try {
              const metadata = await decryptMetadata(
                item.encrypted_metadata,
                key,
                JSON.parse(item.metadata_iv)
              );
              return { ...item, ...metadata };
            } catch (e) {
              console.error(
                `Failed to decrypt metadata for file ID ${item.id}`,
                e
              );
              return { ...item, original_filename: "Decryption Failed" };
            }
          }
          return item;
        })
      );
      setItems(decryptedItems);
    } catch (err) {
      setError("Failed to fetch files and folders.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleCreateFolder = async () => {
    const folderName = prompt("Enter new folder name:");
    if (folderName && encryptionKey) {
      await api.post("/folders", { name: folderName, parent_id: currentFolderId });
      fetchItems(encryptionKey, currentFolderId);
    }
  };

  const handleFolderSelect = (folder) => {
    setCurrentFolderId(folder.id);
    setPath((prevPath) => [...prevPath, { id: folder.id, name: folder.name }]);
  };

  const handleBreadcrumbNavigate = (folderId, index) => {
    setCurrentFolderId(folderId);
    setPath((prevPath) => prevPath.slice(0, index + 1));
  };

  useEffect(() => {
    if (encryptionKey) {
      fetchItems(encryptionKey, currentFolderId);
    }
  }, [currentFolderId, encryptionKey, fetchItems]);

  useEffect(() => {
    const promptForPasswordAndDeriveKey = async () => {
      if (hasAskedPassword.current || !user) return;
      hasAskedPassword.current = true;

      const password = prompt("Please enter your password to access your files:");
      if (password) {
        try {
          const key = await deriveKeyFromPassword(password, user.email);
          setEncryptionKey(key);
        } catch (e) {
          alert("Failed to derive encryption key. Please check your password.");
          handleLogout();
        }
      } else {
        alert("A password is required to view your files.");
        handleLogout();
      }
    };

    promptForPasswordAndDeriveKey();
  }, [user, handleLogout]);

  return (
    <div className="h-screen flex flex-col font-sans">
      {/* Header */}
      <header className="flex-shrink-0 flex items-center justify-between p-4 border-b bg-white">
        <h1 className="text-2xl font-semibold text-gray-800">My Drive</h1>
        <div className="flex items-center space-x-4">
          <span className="text-gray-600">{user?.email}</span>

          {/* Ask AI button */}
          <button
            onClick={() => setAIChatOpen(true)}
            className="px-4 py-2 text-sm font-medium text-white bg-purple-600 rounded-md hover:bg-purple-700"
          >
            Ask AI
          </button>

          {/* Logout button */}
          <button
            onClick={handleLogout}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex-grow flex min-h-0">
        {/* Sidebar */}
        <aside className="w-64 p-4 border-r bg-gray-50 flex-shrink-0">
          <div className="space-y-2">
            <button
              onClick={() => setUploadModalOpen(true)}
              className="w-full flex items-center justify-center px-4 py-3 text-white bg-blue-600 rounded-full shadow-md hover:bg-blue-700"
            >
              New File
            </button>

            <button
              onClick={handleCreateFolder}
              className="w-full flex items-center justify-center px-4 py-3 text-gray-700 bg-white border rounded-full shadow-md hover:bg-gray-100"
            >
              New Folder
            </button>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-grow p-8 overflow-y-auto bg-gray-100">
          <Breadcrumbs path={path} onNavigate={handleBreadcrumbNavigate} />

          {error && <p className="text-red-500">{error}</p>}
          {isLoading ? (
            <p>Loading items...</p>
          ) : (
            <ItemGrid
              items={items}
              onFileSelect={setSelectedFile}
              onFolderSelect={handleFolderSelect}
            />
          )}
        </main>
      </div>

      {/* Upload Modal */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setUploadModalOpen(false)}

        encryptionKey={encryptionKey}
        currentFolderId={currentFolderId}
      />

      {/* File Viewer */}
      {selectedFile && (
        <FileViewerModal
          file={selectedFile}
          onClose={() => setSelectedFile(null)}
          encryptionKey={encryptionKey}
        />
      )}

      {/* AI Chat */}
      {isAIChatOpen && (
        <AIChatPanel
          onClose={() => setAIChatOpen(false)}
          currentFolderId={currentFolderId}
        />
      )}
    </div>
  );
};

export default DashboardPage;
