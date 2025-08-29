import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api } from "../services/api";
import { decryptMetadata, decryptFile } from "../services/crypto";
import { Loader2, AlertCircle, FileText, Download, X } from "lucide-react";

const FileViewerModal = ({ file, onClose, encryptionKey }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [decryptedContentUrl, setDecryptedContentUrl] = useState(null);
  const [isText, setIsText] = useState(false);
  const [isImage, setIsImage] = useState(false);
  const [textContent, setTextContent] = useState("");

  const decryptAndLoadFile = useCallback(async () => {
    if (!file || !encryptionKey) return;

    setIsLoading(true);
    setError("");
    setDecryptedContentUrl(null);
    setIsText(false);
    setIsImage(false);

    try {
      const response = await api.get(`/files/download/${file.id}`);
      const { download_url, encrypted_metadata, metadata_iv, file_iv } =
        response.data;
      const metadata = await decryptMetadata(
        encrypted_metadata,
        encryptionKey,
        JSON.parse(metadata_iv)
      );
      const fileResponse = await fetch(download_url);
      const encryptedFileBuffer = await fileResponse.arrayBuffer();
      const decryptedFile = await decryptFile(
        encryptedFileBuffer,
        encryptionKey,
        JSON.parse(file_iv)
      );

      let mimeType = metadata.mimeType;
      const filename = metadata.original_filename || "";
      if (!mimeType && filename) {
        const extension = filename.split(".").pop().toLowerCase();
        const mimeMap = {
          pdf: "application/pdf",
          docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          csv: "text/csv",
          jpg: "image/jpeg",
          jpeg: "image/jpeg",
          png: "image/png",
          txt: "text/plain",
        };
        mimeType = mimeMap[extension] || "application/octet-stream";
      }

      if (mimeType.startsWith("text/")) {
        const decoder = new TextDecoder();
        setTextContent(decoder.decode(decryptedFile));
        setIsText(true);
      } else {
        const blob = new Blob([decryptedFile], { type: mimeType });
        setDecryptedContentUrl(URL.createObjectURL(blob));
        if (mimeType.startsWith("image/")) setIsImage(true);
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
      if (decryptedContentUrl) URL.revokeObjectURL(decryptedContentUrl);
    };
  }, [decryptAndLoadFile]);

  return (
    <AnimatePresence>
      <motion.div
        key="modal"
        className="fixed inset-0 z-50 flex flex-col bg-gray-900/80 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        {/* Header */}
        <motion.header
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex-shrink-0 flex items-center justify-between p-4 text-white bg-gradient-to-r from-slate-900/90 to-slate-800/90 backdrop-blur-md shadow-lg"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 min-w-0">
            <FileText size={22} className="flex-shrink-0 text-slate-300" />
            <h3
              className="font-semibold truncate max-w-[60vw]"
              title={file.original_filename}
            >
              {file.original_filename || "Loading..."}
            </h3>
          </div>
          <div className="flex items-center gap-3">
            {decryptedContentUrl && !isText && (
              <a
                href={decryptedContentUrl}
                download={file.original_filename}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-100 text-sm font-medium transition"
              >
                <Download size={18} />
                <span className="hidden sm:inline">Download</span>
              </a>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-red-500/80 text-white transition"
              aria-label="Close viewer"
              title="Close"
            >
              <X size={22} />
            </button>
          </div>
        </motion.header>

        {/* Content */}
        <motion.div
          initial={{ scale: 0.98, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="flex-grow flex items-center justify-center p-4 md:p-8 overflow-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {isLoading && (
            <div className="flex flex-col items-center gap-2 text-white">
              <Loader2 size={34} className="animate-spin" />
              <span className="text-sm">Decrypting...</span>
            </div>
          )}
          {error && (
            <div className="flex flex-col items-center gap-2 text-red-400">
              <AlertCircle size={34} />
              <span>{error}</span>
            </div>
          )}
          {isText ? (
            <pre className="whitespace-pre-wrap text-sm bg-slate-900 text-slate-100 p-6 rounded-xl max-w-5xl w-full h-full overflow-auto shadow-xl border border-slate-700">
              {textContent}
            </pre>
          ) : isImage ? (
            <motion.img
              src={decryptedContentUrl}
              alt={file.original_filename}
              className="max-w-full max-h-full object-contain rounded-xl shadow-2xl cursor-zoom-in"
              whileHover={{ scale: 1.02 }}
            />
          ) : (
            decryptedContentUrl && (
              <iframe
                src={decryptedContentUrl}
                title="Decrypted File"
                className="w-full h-full max-w-6xl bg-white border-none rounded-xl shadow-2xl"
              />
            )
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default FileViewerModal;
