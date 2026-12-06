import { useEffect, useState } from "react";
import {
  Globe,
  Link2,
  Menu,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  Workflow,
} from "lucide-react";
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
  { id: "chat", label: "Knowledge Chat", icon: MessageSquare },
  { id: "url", label: "Documents & Web Import", icon: Link2 },
  { id: "automation", label: "Automation Hub", icon: Workflow },
];

const LANGUAGES = ["Auto", "English", "Sinhala", "Tamil"];

export default function App() {
  const [activeTab, setActiveTab] = useState("chat");
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [health, setHealth] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Lifted chat state so switching tabs preserves conversation & background requests
  const [messages, setMessages] = useState([]);
  const [language, setLanguage] = useState("Auto");
  const [chatSending, setChatSending] = useState(false);
  const [selectedTags, setSelectedTags] = useState([]);
  const [selectedDocIds, setSelectedDocIds] = useState([]);

  function handleToggleTag(tag) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function handleToggleDocId(docId) {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  }

  function handleClearScope() {
    setSelectedTags([]);
    setSelectedDocIds([]);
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
    setSelectedDocIds((prev) => prev.filter((id) => id !== documentId));
  }

  async function handleIngestUrl(payload) {
    const result = await ingestOrSummarizeUrl(payload);
    if (result.imported) {
      const docs = await fetchDocuments();
      setDocuments(docs);
    }
    return result;
  }

  async function handleSendQuestion(questionText) {
    const trimmed = questionText.trim();
    if (!trimmed || chatSending) return;

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setChatSending(true);

    try {
      const data = await sendChatMessage({
        question: trimmed,
        language,
        tags: selectedTags,
        documentIds: selectedDocIds,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.answer,
          sources: data.sources || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: `Error: ${err.message}`,
          sources: [],
          isError: true,
        },
      ]);
    } finally {
      setChatSending(false);
    }
  }

  const systemOk = health?.status === "ok";

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50">
      {/* Full-Width Unified Top Header */}
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-slate-200 bg-white py-2.5 pl-4 pr-4 sm:pr-6">
        {/* Left: Brand + Status */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Open documents sidebar"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sltb-700 text-white shadow-sm">
            <ShieldCheck className="h-4 w-4" />
          </div>

          <div className="hidden min-w-0 sm:block">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold text-slate-900">
                Multilingual Knowledge Assistant
              </h1>
              <span
                title={
                  health === null
                    ? "Checking services..."
                    : systemOk
                    ? "PostgreSQL & Ollama Connected"
                    : "Service degraded"
                }
                className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                  health === null
                    ? "bg-slate-300"
                    : systemOk
                    ? "bg-emerald-500"
                    : "bg-amber-500"
                }`}
              />
            </div>
            <p className="truncate text-[11px] text-slate-500">
              Powered by Ollama RAG, pgvector &amp; n8n Automation
            </p>
          </div>
        </div>

        {/* Center: Always-Centered 3-Tab Switcher */}
        <nav className="inline-flex rounded-xl bg-slate-100 p-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === id
                  ? "bg-white text-sltb-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{label}</span>
              {id === "chat" && chatSending && activeTab !== "chat" && (
                <span
                  className="h-2 w-2 animate-pulse rounded-full bg-sltb-700"
                  title="Generating reply in background..."
                />
              )}
            </button>
          ))}
        </nav>

        {/* Right: Chat Controls */}
        <div className="flex items-center justify-end gap-2">
          {activeTab === "chat" && (
            <>
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
                <Globe className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden text-slate-600 lg:inline">Reply:</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="bg-transparent font-semibold text-slate-800 focus:outline-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">New Chat</span>
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {/* Main Body: Sidebar + Active Page */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <DocumentSidebar
          documents={documents}
          onDelete={handleDelete}
          onGoToImport={() => {
            setActiveTab("url");
            setSidebarOpen(false);
          }}
          loading={loadingDocs}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {activeTab === "chat" && (
            <ChatWindow
              messages={messages}
              sending={chatSending}
              documents={documents}
              selectedTags={selectedTags}
              selectedDocIds={selectedDocIds}
              onToggleTag={handleToggleTag}
              onToggleDocId={handleToggleDocId}
              onClearScope={handleClearScope}
              onSendMessage={handleSendQuestion}
            />
          )}
          {activeTab === "url" && (
            <UrlImportPage
              onUpload={handleUpload}
              onIngestUrl={handleIngestUrl}
              onChatWithTag={() => setActiveTab("chat")}
            />
          )}
          {activeTab === "automation" && <AutomationHubPage />}
        </div>
      </div>
    </div>
  );
}
