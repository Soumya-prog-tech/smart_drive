import React from "react";
import { FileIcon, FolderIcon } from "./Icons.jsx";

const ItemGrid = ({ items, onFileSelect, onFolderSelect }) => {
  if (!items || items.length === 0) {
    return (
      <p className="text-center text-gray-400 mt-12 text-sm">
        📂 This folder is empty
      </p>
    );
  }

  const handleOpen = (item) => {
    if (item.type === "folder") {
      onFolderSelect(item);
    } else {
      onFileSelect(item);
    }
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
      {items.map((item) => (
        <div
          key={item.id}
          tabIndex={0}
          onClick={() => handleOpen(item)} // 🔥 single click opens
          onKeyDown={(e) => e.key === "Enter" && handleOpen(item)}
          className="flex flex-col items-center justify-center p-4 rounded-xl border border-gray-200 bg-white 
                     text-center cursor-pointer transition-all duration-200 
                     hover:shadow-md hover:scale-105 hover:border-blue-400 active:scale-95"
        >
          <div
            className={`w-14 h-14 flex items-center justify-center rounded-lg ${
              item.type === "folder" ? "text-yellow-500" : "text-blue-500"
            }`}
          >
            {item.type === "folder" ? (
              <FolderIcon size={48} />
            ) : (
              <FileIcon size={48} />
            )}
          </div>
          <p
            className="mt-2 text-sm text-center text-gray-700 truncate w-full flex items-center justify-center gap-1"
            title={item.displayName || item.original_filename || item.name}
          >
            {item.displayName || item.original_filename || item.name}
            {item.__metaDecryptFailed && (
              <span
                className="text-xs text-red-500"
                title="Metadata could not be decrypted"
              >
                ⚠
              </span>
            )}
          </p>
        </div>
      ))}
    </div>
  );
};

export default ItemGrid;
