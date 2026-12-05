import { useEffect, useState } from "react";
import {
  deleteDocument,
  fetchDocuments,
  fetchHealth,
  sendChatMessage,
  uploadDocument,
} from "./api";
import ChatWindow from "./components/ChatWindow";
import DocumentSidebar from "./components/DocumentSidebar";

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [health, setHealth] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  async function handleUpload(file) {
    const result = await uploadDocument(file);
    const docs = await fetchDocuments();
    setDocuments(docs);
    return result;
  }

  async function handleDelete(documentId) {
    await deleteDocument(documentId);
    setDocuments((prev) => prev.filter((doc) => doc.id !== documentId));
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <DocumentSidebar
        documents={documents}
        onUpload={handleUpload}
        onDelete={handleDelete}
        loading={loadingDocs}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <ChatWindow
        onSend={sendChatMessage}
        health={health}
        onOpenSidebar={() => setSidebarOpen(true)}
      />
    </div>
  );
}
