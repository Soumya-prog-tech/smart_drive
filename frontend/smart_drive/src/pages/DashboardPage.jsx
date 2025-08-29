import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useContext,
} from "react";
import { motion } from "framer-motion";
import { AuthContext } from "../App";
import { api } from "../services/api";
import { deriveKeyFromPassword, decryptMetadata } from "../services/crypto";

// --- UI & Icons ---
import {
  FolderPlus,
  FilePlus,
  LogOut,
  BotMessageSquare,
  Loader2,
  AlertCircle,
  UserCircle2,
} from "lucide-react";

// --- Component Imports ---
import ItemGrid from "../components/ItemGrid";
import Breadcrumbs from "../components/Breadcrumbs";
import UploadModal from "../components/UploadModal";
import FileViewerModal from "../components/FileViewerModal";
import AIChatPanel from "../components/AIChatPanel";
import PasswordModal from "../components/PasswordModal";
import NewFolderModal from "../components/NewFolderModal";
import SkeletonGrid from "../components/SkeletonGrid";

const DashboardPage = () => {
  const { user, setIsAuthenticated, setUser } = useContext(AuthContext);

  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [encryptionKey, setEncryptionKey] = useState(null);

  const [isUploadModalOpen, setUploadModalOpen] = useState(false);
  const [isAIChatOpen, setAIChatOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  const [currentFolderId, setCurrentFolderId] = useState("root");
  const [path, setPath] = useState([{ id: "root", name: "My Drive" }]);
  const [isPasswordModalOpen, setPasswordModalOpen] = useState(false);
const [isNewFolderModalOpen, setNewFolderModalOpen] = useState(false);
const [isCreatingFolder, setIsCreatingFolder] = useState(false);

  const hasAskedPassword = useRef(false);

  const handleLogout = useCallback(() => {
    localStorage.removeItem("accessToken");
    setEncryptionKey(null);
    setIsAuthenticated(false);
    setUser(null);
  }, [setIsAuthenticated, setUser]);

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
              console.error(`Failed to decrypt metadata for file ID ${item.id}`, e);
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

 
const handleCreateFolder = async (folderName) => {
  if (!folderName || !encryptionKey) return;
  setIsCreatingFolder(true);
  try {
    await api.post("/folders", { name: folderName, parent_id: currentFolderId });
    fetchItems(encryptionKey, currentFolderId);
    setNewFolderModalOpen(false);
  } catch (err) {
    console.error("Failed to create folder", err);
  } finally {
    setIsCreatingFolder(false);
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

// open modal when needed
useEffect(() => {
  if (!hasAskedPassword.current && user) {
    hasAskedPassword.current = true;
    setPasswordModalOpen(true);
  }
}, [user]);

// handle submission
const handlePasswordSubmit = async (password) => {
  try {
    const key = await deriveKeyFromPassword(password, user.email);
    setEncryptionKey(key);
    setPasswordModalOpen(false);
  } catch (e) {
    alert("Failed to derive encryption key. Please check your password.");
    handleLogout();
  }
};



  const currentFolderName = path[path.length - 1]?.name || "My Drive";

  return (
    <div className="h-screen w-screen flex flex-col font-sans bg-gradient-to-br from-slate-50 to-slate-100 text-slate-800">
      {/* Header */}
      <header className="flex-shrink-0 sticky top-0 z-40 flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white/70 backdrop-blur-lg shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">🔐 Secure Drive</h1>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <UserCircle2 className="text-slate-500" size={22} />
            <span className="text-sm text-slate-600 hidden sm:block">{user?.email}</span>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-red-100 hover:text-red-700 transition-all"
          >
            <LogOut size={16} />
            <span className="hidden md:block">Logout</span>
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex-grow flex min-h-0">
        {/* Sidebar */}
        <aside className="w-64 p-4 border-r border-slate-200 bg-white/80 backdrop-blur-md shadow-sm flex-shrink-0 hidden md:block">
          <div className="space-y-3">
            <motion.button
              whileTap={{ scale: 0.97 }}
              whileHover={{ scale: 1.02 }}
              onClick={() => setUploadModalOpen(true)}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 font-semibold text-white bg-sky-600 rounded-lg shadow-sm hover:bg-sky-700 transition-all"
            >
              <FilePlus size={20} />
              New File
            </motion.button>
<motion.button
  whileTap={{ scale: 0.97 }}
  whileHover={{ scale: 1.02 }}
  onClick={() => setNewFolderModalOpen(true)}
  className="w-full flex items-center justify-center gap-3 px-4 py-3 font-semibold text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-all"
>
  <FolderPlus size={20} />
  New Folder
</motion.button>

          </div>
        </aside>

        {/* Main content */}
        <main className="flex-grow p-6 md:p-8 overflow-y-auto">
          <Breadcrumbs path={path} onNavigate={handleBreadcrumbNavigate} />
          <div className="flex items-center justify-between mt-4 mb-6">
            <h2 className="text-2xl font-bold text-slate-800">
              {currentFolderName}
            </h2>
            <span className="text-sm text-slate-500">
              {items.length} item{items.length !== 1 ? "s" : ""}
            </span>
          </div>

{isLoading ? (
  <SkeletonGrid count={12} />   
) : error ? (
  <div className="flex flex-col items-center justify-center h-full text-red-500">
    <AlertCircle className="mb-2" size={32} />
    <p>{error}</p>
  </div>
) : items.length === 0 ? (
  <div className="flex flex-col items-center justify-center h-full text-slate-400">
    <FolderPlus size={48} />
    <p className="mt-2">This folder is empty</p>
  </div>
) : (
  <ItemGrid
    items={items}
    onFileSelect={setSelectedFile}
    onFolderSelect={handleFolderSelect}
  />
)}

        </main>
      </div>

      {/* Floating AI Chat Button */}
      <motion.button
        onClick={() => setAIChatOpen(true)}
        className="fixed bottom-8 right-8 w-16 h-16 bg-violet-600 text-white rounded-full shadow-xl flex items-center justify-center hover:bg-violet-700 transition-transform focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-violet-500"
        whileHover={{ scale: 1.1 }}
        animate={{ boxShadow: ["0 0 0 0 rgba(139,92,246,0.6)", "0 0 0 12px rgba(139,92,246,0)"] }}
        transition={{ repeat: Infinity, duration: 1.5 }}
        aria-label="Ask AI"
      >
        <BotMessageSquare size={32} />
      </motion.button>

      {/* Modals */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onUploadSuccess={() => {
          setUploadModalOpen(false);
          fetchItems(encryptionKey, currentFolderId);
        }}
        encryptionKey={encryptionKey}
        currentFolderId={currentFolderId}
      />

      {selectedFile && (
        <FileViewerModal
          file={selectedFile}
          onClose={() => setSelectedFile(null)}
          encryptionKey={encryptionKey}
        />
      )}
{isAIChatOpen && (
  <AIChatPanel
    onClose={() => setAIChatOpen(false)}
    currentFolderId={currentFolderId}
    // 🔹 Ask user permission before giving drive context
    requestDriveAccess={async () => {
      return window.confirm(
        "Allow AI Assistant to access your Drive context? " +
        "If denied, files remain encrypted and inaccessible."
      );
    }}
  />
)}
      <PasswordModal
  isOpen={isPasswordModalOpen}
  onSubmit={handlePasswordSubmit}
  onCancel={handleLogout}
/>
<NewFolderModal
  isOpen={isNewFolderModalOpen}
  onClose={() => setNewFolderModalOpen(false)}
  onCreate={handleCreateFolder}
  loading={isCreatingFolder}
/>

    </div>
  );
};

export default DashboardPage;
