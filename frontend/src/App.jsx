import { useEffect, useState } from "react";
import { Link2, MessageSquare, Workflow } from "lucide-react";
import {
  deleteDocument,
  fetchDocuments,
  fetchHealth,
  ingestOrSummarizeUrl,
  sendChatMessage,
  uploadDocument,
} from "./api";
import AutomationHubPage from "./components/AutomationHubPage";
import ChatWindow from "./components/ChatWindow";
import DocumentSidebar from "./components/DocumentSidebar";
import UrlImportPage from "./components/UrlImportPage";

const TABS = [
  { id: "chat", label: "Document Chat", icon: MessageSquare },
  { id: "url", label: "URL & Web Import", icon: Link2 },
  { id: "automation", label: "Automation Hub", icon: Workflow },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("chat");
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [health, setHealth] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Lifted chat state so switching tabs preserves conversation history
  const [messages, setMessages] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]);

  function handleToggleTag(tag) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function handleClearTags() {
    setSelectedTags([]);
  }

  async function loadInitialData() {
    setLoadingDocs(true);
    try {
      const [docs, healthData] = await Promise.all([
        fetchDocuments(),
        fetchHealth().catch(() => ({ status: "degraded" })),
      ]);
      setDocuments(docs);
      setHealth(healthData);
    } catch (err) {
      console.error("Failed to load initial data:", err);
      setHealth({ status: "degraded" });
    } finally {
      setLoadingDocs(false);
    }
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  async function handleUpload(file, tag) {
    const result = await uploadDocument(file, tag);
    const docs = await fetchDocuments();
    setDocuments(docs);
    return result;
  }

  async function handleDelete(documentId) {
    await deleteDocument(documentId);
    setDocuments((prev) => prev.filter((doc) => doc.id !== documentId));
  }

  async function handleIngestUrl(payload) {
    const result = await ingestOrSummarizeUrl(payload);
    if (result.imported) {
      const docs = await fetchDocuments();
      setDocuments(docs);
    }
    return result;
  }

  function handleChatWithTag(tag) {
    setSelectedTags([tag]);
    setActiveTab("chat");
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <DocumentSidebar
        documents={documents}
        selectedTags={selectedTags}
        onToggleTag={handleToggleTag}
        onClearTags={handleClearTags}
        onUpload={handleUpload}
        onDelete={handleDelete}
        loading={loadingDocs}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Three-Tab Switcher */}
        <nav className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
          <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeTab === id
                    ? "bg-white text-sltb-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </nav>

        {activeTab === "chat" && (
          <ChatWindow
            messages={messages}
            setMessages={setMessages}
            selectedTags={selectedTags}
            onClearTags={handleClearTags}
            onSend={sendChatMessage}
            health={health}
            onOpenSidebar={() => setSidebarOpen(true)}
          />
        )}
        {activeTab === "url" && (
          <UrlImportPage
            onIngestUrl={handleIngestUrl}
            onChatWithTag={handleChatWithTag}
          />
        )}
        {activeTab === "automation" && <AutomationHubPage />}
      </div>
    </div>
  );
}
