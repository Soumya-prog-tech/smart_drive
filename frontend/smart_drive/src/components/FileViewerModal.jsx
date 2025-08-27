import React, { useState, useEffect, useCallback, useRef, createContext, useContext } from 'react';

// --- Service Imports ---
// Make sure the paths are correct for your project structure.
import { api } from '../services/api';
import { deriveKeyFromPassword, decryptMetadata, decryptFile } from '../services/crypto';


// --- React Components ---

// 1. Auth Context
const AuthContext = createContext(null);

// 2. FileIcon Component
const FileIcon = ({ contentType }) => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
};

// 3. FileGrid Component

// 5. FileViewerModal Component (UPDATED)
const FileViewerModal = ({ file, onClose, encryptionKey }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [decryptedContentUrl, setDecryptedContentUrl] = useState(null);
  const [isText, setIsText] = useState(false);
  const [isImage, setIsImage] = useState(false);
  const [textContent, setTextContent] = useState('');

  const decryptAndLoadFile = useCallback(async () => {
    if (!file || !encryptionKey) return;

    setIsLoading(true);
    setError("");
    setDecryptedContentUrl(null);
    setIsText(false);
    setIsImage(false);

    try {
      const response = await api.get(`/files/download/${file.id}`);
      const { download_url, encrypted_metadata, metadata_iv, file_iv } = response.data;
      const metadata = await decryptMetadata(encrypted_metadata, encryptionKey, JSON.parse(metadata_iv));
      const fileResponse = await fetch(download_url);
      const encryptedFileBuffer = await fileResponse.arrayBuffer();
      const decryptedFile = await decryptFile(encryptedFileBuffer, encryptionKey, JSON.parse(file_iv));

      // --- FIX START ---
      // Infer mime type from filename if not present in metadata. This helps browsers
      // display files like PDFs inline instead of downloading them. Note that complex
      // formats like .docx or .xlsx may still be downloaded by the browser as it
      // lacks a native viewer.
      let mimeType = metadata.mimeType;
      const filename = metadata.original_filename || '';
      if (!mimeType && filename) {
        const extension = filename.split('.').pop().toLowerCase();
        switch (extension) {
            case 'pdf':
                mimeType = 'application/pdf';
                break;
            case 'docx':
                mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
                break;
            case 'pptx':
                mimeType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
                break;
            case 'xlsx':
                mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
                break;
            case 'csv':
                mimeType = 'text/csv';
                break;
            case 'jpg':
            case 'jpeg':
                mimeType = 'image/jpeg';
                break;
            case 'png':
                mimeType = 'image/png';
                break;
            case 'txt':
                mimeType = 'text/plain';
                break;
        }
      }
      mimeType = mimeType || 'application/octet-stream'; // Final fallback
      // --- FIX END ---

      if (mimeType.startsWith("text/")) {
        const decoder = new TextDecoder();
        setTextContent(decoder.decode(decryptedFile));
        setIsText(true);
      } else {
        const blob = new Blob([decryptedFile], { type: mimeType });
        setDecryptedContentUrl(URL.createObjectURL(blob));
        if (mimeType.startsWith("image/")) {
            setIsImage(true);
        }
      }
    } catch (err) {
      console.error("File viewing failed:", err);
      setError("Could not load or decrypt this file.");
    } finally {
      setIsLoading(false);
    }
  }, [file, encryptionKey]);

  useEffect(() => {
    decryptAndLoadFile();
    return () => {
      if (decryptedContentUrl) {
        URL.revokeObjectURL(decryptedContentUrl);
      }
    };
  }, [decryptAndLoadFile]);

  return (
    // HIGHLIGHT: Darker backdrop and onClick to close modal when clicking outside the content.
    <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 p-4" onClick={onClose}>
      {/* HIGHLIGHT: Wider max-width for better viewing and stopPropagation to prevent closing when clicking inside. */}
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl h-full max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* HIGHLIGHT: Header with a light background for visual separation. */}
        <header className="flex items-center justify-between p-3 border-b bg-gray-100 rounded-t-lg">
            <h3 className="font-semibold text-gray-800 truncate pr-4" title={file.original_filename}>{file.original_filename || 'Loading...'}</h3>
            <button onClick={onClose} className="text-gray-600 hover:text-gray-900 transition-colors p-1 rounded-full">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
            </button>
        </header>
        {/* HIGHLIGHT: Content area with a subtle background and centered content. */}
        <div className="flex-grow overflow-auto p-4 flex items-center justify-center bg-gray-50 rounded-b-lg">
          {isLoading && <p className="text-center text-gray-600">Loading and decrypting file...</p>}
          {error && <p className="text-center text-red-600">{error}</p>}
          {isText ? (
            <pre className="whitespace-pre-wrap text-sm bg-white p-4 rounded w-full h-full">{textContent}</pre>
          ) : isImage ? (
            <img src={decryptedContentUrl} alt={file.original_filename} className="max-w-full max-h-full object-contain" />
          ) : (
            decryptedContentUrl && <iframe src={decryptedContentUrl} title="Decrypted File" className="w-full h-full border-none" />
          )}
        </div>
      </div>
    </div>
  );
};

export default FileViewerModal;