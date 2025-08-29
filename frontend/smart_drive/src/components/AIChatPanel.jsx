// components/AIChatPanel.jsx
import React, { useState, useMemo } from "react";
import { X } from "lucide-react";
import AIConsentModal from "./AIConsentModal"; // you already have or stub this

// ✅ Mock context builders
const mockBuildMetadataContext = (items) =>
  items.map((i) => ({
    id: i.id,
    name: i.original_filename || i.name,
    type: i.type,
    size: i.size,
    created_at: i.created_at,
  }));

const mockBuildContentSnippets = async (ids) => {
  return ids.map((id) => ({
    id,
    snippet: `📄 Mock snippet for file ${id}`,
  }));
};

// ✅ Mock AI route
const mockAskAI = async (question, context) => {
  console.log("🔹 Mock AI request:", { question, context });
  return {
    data: {
      answer: `🤖 Mock AI says: "${question}" (scope=${context.scope}, files=${context.item_ids.length})`,
    },
  };
};

const AIChatPanel = ({
  onClose,
  currentFolderId,
  items = [],
  selectedItems = [],
  encryptionKey,
}) => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isConsentOpen, setConsentOpen] = useState(false);
  const [pendingQuestion, setPendingQuestion] = useState(null);

  // remember consent in session
  const [consent, setConsent] = useState(() => {
    const raw = sessionStorage.getItem("ai_consent");
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const consentValid = useMemo(() => {
    if (!consent) return false;
    if (!consent.remember) return false;
    const age = Date.now() - consent.timestamp;
    return age < consent.ttlMinutes * 60_000;
  }, [consent]);

  const openConsentIfNeeded = async (question) => {
    if (consentValid) {
      await handleAskWithConsent(question, consent);
    } else {
      setPendingQuestion(question);
      setConsentOpen(true);
    }
  };

  const onConfirmConsent = async (c) => {
    const payload = { ...c, timestamp: Date.now() };
    if (c.remember) {
      sessionStorage.setItem("ai_consent", JSON.stringify(payload));
      setConsent(payload);
    } else {
      setConsent(null);
      sessionStorage.removeItem("ai_consent");
    }
    setConsentOpen(false);
    if (pendingQuestion) {
      await handleAskWithConsent(pendingQuestion, payload);
      setPendingQuestion(null);
    }
  };

  const handleAsk = async () => {
    const q = input.trim();
    if (!q) return;
    setMessages((m) => [...m, { role: "user", content: q }]);
    setInput("");
    await openConsentIfNeeded(q);
  };

  const handleAskWithConsent = async (question, c) => {
    try {
      // build mock context
      let ctx = {
        scope: c.scope,
        item_ids: [],
        metadata: [],
        snippets: [],
        folder_id: currentFolderId,
      };

      if (c.scope === "metadata") {
        ctx.metadata = mockBuildMetadataContext(items);
      } else if (c.scope === "selected") {
        ctx.item_ids = c.itemIds || selectedItems.map((i) => i.id);
        ctx.snippets = await mockBuildContentSnippets(ctx.item_ids);
      } else if (c.scope === "folder") {
        const folderItemIds = items.filter((i) => i.type === "file").map((i) => i.id);
        ctx.item_ids = folderItemIds;
        ctx.snippets = await mockBuildContentSnippets(folderItemIds);
      } else if (c.scope === "whole_drive") {
        ctx.item_ids = items.filter((i) => i.type === "file").map((i) => i.id);
        ctx.snippets = await mockBuildContentSnippets(ctx.item_ids);
      }

      const resp = await mockAskAI(question, ctx);

      setMessages((m) => [...m, { role: "assistant", content: resp.data.answer }]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "⚠️ Couldn’t process securely, try narrowing scope." },
      ]);
    }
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
            onKeyDown={(e) => e.key === "Enter" && handleAsk()}
          />
          <button
            onClick={handleAsk}
            className="px-4 py-2 bg-purple-600 text-white rounded-full hover:bg-purple-700"
          >
            Send
          </button>
        </div>
      </div>

      {/* Consent modal */}
      <AIConsentModal
        isOpen={isConsentOpen}
        onClose={() => setConsentOpen(false)}
        onConfirm={onConfirmConsent}
        suggestedScope="metadata"
        preselectedItemIds={selectedItems.map((i) => i.id)}
      />
    </div>
  );
};

export default AIChatPanel;
