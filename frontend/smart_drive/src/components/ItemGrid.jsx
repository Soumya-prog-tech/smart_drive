import React from 'react';
import { FileIcon, FolderIcon } from './Icons.jsx';

const ItemGrid = ({ items, onFileSelect, onFolderSelect }) => {
  if (!items || items.length === 0) {
    return <p className="text-center text-gray-500 mt-10">This folder is empty.</p>;
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex flex-col items-center justify-center p-4 bg-white rounded-lg border border-gray-200 hover:shadow-md hover:border-blue-500 cursor-pointer transition-all duration-200"
          onDoubleClick={() => item.type === 'folder' ? onFolderSelect(item) : onFileSelect(item)}
        >
          {item.type === 'folder' ? <FolderIcon /> : <FileIcon />}
          <p className="mt-2 text-sm text-center text-gray-700 truncate w-full" title={item.name || item.original_filename}>
            {item.name || item.original_filename}
          </p>
        </div>
      ))}
    </div>
  );
};

export default ItemGrid;
