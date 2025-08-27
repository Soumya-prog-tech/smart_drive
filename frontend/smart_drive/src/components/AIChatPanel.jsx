// AIChatPanel.jsx
import React, { useState } from "react";
import { X } from "lucide-react";

const AIChatPanel = ({ onClose, currentFolderId }) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");

  const handleSend = () => {
    if (!input.trim()) return;
    setMessages([...messages, { role: "user", content: input }]);
    setInput("");
    // 🔹 call your backend here
  };

  return (
    <div className="fixed inset-y-0 right-0 w-[30%] bg-white shadow-2xl border-l border-gray-200 flex flex-col transition-transform duration-300 ease-in-out z-50">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
        <h2 className="text-lg font-semibold text-gray-700">
          AI Assistant
          <span className="block text-xs text-gray-500">
            Folder: {currentFolderId}
          </span>
        </h2>
        <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
          <X size={20} />
        </button>
      </div>

      {/* Chat history */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`p-3 rounded-2xl max-w-[80%] ${
              m.role === "user"
                ? "ml-auto bg-purple-600 text-white"
                : "mr-auto bg-gray-200 text-gray-800"
            }`}
          >
            {m.content}
          </div>
        ))}
      </div>

      {/* Input */}
      <div className="p-3 border-t bg-white">
        <div className="flex items-center space-x-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask something..."
            className="flex-1 px-4 py-2 border rounded-full focus:ring-2 focus:ring-purple-400 outline-none"
          />
          <button
            onClick={handleSend}
            className="px-4 py-2 bg-purple-600 text-white rounded-full hover:bg-purple-700"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
};

export default AIChatPanel;
