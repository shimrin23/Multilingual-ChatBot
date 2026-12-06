import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FolderOpen,
  Loader2,
  Tag,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";

const SUGGESTED_TAGS = ["General", "SLTB", "HR", "Study", "Legal", "Web"];

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentSidebar({
  documents,
  selectedTags,
  onToggleTag,
  onClearTags,
  onUpload,
  onDelete,
  loading,
  isOpen,
  onClose,
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadTag, setUploadTag] = useState("General");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!statusMsg) return;
    const timer = setTimeout(() => setStatusMsg(""), 4000);
    return () => clearTimeout(timer);
  }, [statusMsg]);

  function handleFileSelect(file) {
    if (!file) return;
    setSelectedFile(file);
    setErrorMsg("");
    setStatusMsg("");
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFileSelect(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedFile || uploading) return;

    setUploading(true);
    setErrorMsg("");
    setStatusMsg("");
    try {
      const result = await onUpload(selectedFile, uploadTag.trim() || "General");
      setStatusMsg(
        `Indexed "${result.filename}" under [${result.tag}] (${result.chunk_count} chunks${
          result.ocr_pages > 0 ? `, ${result.ocr_pages} OCR pages` : ""
        }).`
      );
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/40 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-80 flex-col border-r border-slate-200 bg-white transition-transform duration-200 md:static md:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sltb-700 text-white shadow-sm">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Knowledge Base</h2>
              <p className="text-xs text-slate-500">PDF, DOCX, TXT &amp; Scanned Docs</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 md:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-4 text-center transition-colors ${dragging
                ? "border-sltb-600 bg-sltb-50"
                : "border-slate-300 bg-slate-50/70 hover:border-sltb-600/60 hover:bg-slate-50"
                }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.tiff,.tif,.bmp"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
                disabled={uploading}
                className="hidden"
              />
              <UploadCloud className="mx-auto mb-2 h-7 w-7 text-sltb-700" />
              {selectedFile ? (
                <div>
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {selectedFile.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {formatBytes(selectedFile.size)} • Ready to upload
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-medium text-slate-700">
                    Drop a file here or <span className="text-sltb-700 underline">browse</span>
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    English, Sinhala &amp; Tamil supported
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <Tag className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <input
                type="text"
                list="kb-tag-suggestions"
                value={uploadTag}
                onChange={(e) => setUploadTag(e.target.value)}
                placeholder="Knowledge Base tag (e.g. General)"
                disabled={uploading}
                className="w-full bg-transparent text-xs text-slate-700 placeholder-slate-400 focus:outline-none"
              />
              <datalist id="kb-tag-suggestions">
                {SUGGESTED_TAGS.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-sltb-700 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-sltb-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Indexing &amp; Embedding...
                </>
              ) : (
                "Upload & Index Document"
              )}
            </button>
          </form>

          {statusMsg && (
            <div className="flex items-start justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{statusMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusMsg("")}
                className="rounded p-0.5 text-emerald-600 hover:bg-emerald-100"
                aria-label="Dismiss message"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Knowledge Bases ({documents.length})
              </h3>
              {selectedTags.length > 0 && (
                <button
                  type="button"
                  onClick={onClearTags}
                  className="text-[11px] font-semibold text-sltb-700 hover:underline"
                >
                  Select All
                </button>
              )}
            </div>

            {documents.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={onClearTags}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    selectedTags.length === 0
                      ? "bg-sltb-700 text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  All ({documents.length})
                </button>
                {[...new Set(documents.map((d) => d.tag || "General"))].map((t) => {
                  const active = selectedTags.includes(t);
                  const count = documents.filter((d) => (d.tag || "General") === t).length;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onToggleTag(t)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? "bg-sltb-700 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {t} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {loading ? (
              <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading documents...
              </div>
            ) : documents.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                No documents indexed yet. Upload a file above to begin.
              </p>
            ) : (
              <ul className="space-y-2">
                {documents
                  .filter(
                    (doc) =>
                      selectedTags.length === 0 ||
                      selectedTags.includes(doc.tag || "General")
                  )
                  .map((doc) => (
                  <li
                    key={doc.id}
                    className="group flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm transition hover:border-slate-300"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-sltb-700" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-800" title={doc.filename}>
                          {doc.filename}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="rounded bg-sltb-50 px-1.5 py-0.2 font-medium text-sltb-700">
                            {doc.tag || "General"}
                          </span>
                          <span>{doc.file_type.toUpperCase()}</span>
                          {doc.page_count ? <span>• {doc.page_count}p</span> : null}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDelete(doc.id)}
                      className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      title="Delete document"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
