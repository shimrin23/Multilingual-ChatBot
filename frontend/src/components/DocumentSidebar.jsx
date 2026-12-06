import { FileText, FolderOpen, Loader2, Plus, Trash2, X } from "lucide-react";

export default function DocumentSidebar({
  documents,
  onDelete,
  onGoToImport,
  loading,
  isOpen,
  onClose,
}) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/40 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-72 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform duration-200 md:static md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sltb-700 text-white shadow-sm">
              <FolderOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Knowledge Base</h2>
              <p className="text-xs text-slate-500">
                {documents.length} indexed {documents.length === 1 ? "file" : "files"}
              </p>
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

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading documents...
            </div>
          ) : documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
              <p className="text-xs text-slate-500">No documents indexed yet.</p>
              <button
                type="button"
                onClick={onGoToImport}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-sltb-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sltb-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Upload or Import
              </button>
            </div>
          ) : (
            <ul className="space-y-2">
              {documents.map((doc) => (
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

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={onGoToImport}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5 text-sltb-700" />
            Add Documents or URLs
          </button>
        </div>
      </aside>
    </>
  );
}
