import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileUp,
  Globe,
  Link2,
  Loader2,
  MessageSquare,
  Sparkles,
  Tag,
  UploadCloud,
  X,
} from "lucide-react";

const LANGUAGES = ["English", "Sinhala", "Tamil"];

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function UrlImportPage({ onUpload, onIngestUrl, onChatWithTag }) {
  // File upload state
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadTag, setUploadTag] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef(null);

  // URL import/summarize state
  const [url, setUrl] = useState("");
  const [language, setLanguage] = useState("English");
  const [tag, setTag] = useState("Web");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!uploadStatus) return;
    const timer = setTimeout(() => setUploadStatus(""), 4000);
    return () => clearTimeout(timer);
  }, [uploadStatus]);

  function handleFileSelect(file) {
    if (!file) return;
    setSelectedFile(file);
    setUploadError("");
    setUploadStatus("");
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    handleFileSelect(e.dataTransfer.files?.[0]);
  }

  async function handleFileSubmit(e) {
    e.preventDefault();
    if (!selectedFile || uploading) return;

    setUploading(true);
    setUploadError("");
    setUploadStatus("");
    try {
      const res = await onUpload(selectedFile, uploadTag.trim() || "Documents");
      if (res.duplicate) {
        setUploadStatus(
          `Skipped "${res.filename}" — already indexed under [${res.tag}].`
        );
      } else {
        setUploadStatus(
          `Indexed "${res.filename}" under [${res.tag}] (${res.chunk_count} chunks${
            res.ocr_pages > 0 ? `, ${res.ocr_pages} OCR pages` : ""
          }).`
        );
      }
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleUrlSubmit(e) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const data = await onIngestUrl({
        url: trimmed,
        language,
        tag: tag.trim() || "Web",
        summarize: true,
        importToKb: true,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopySummary() {
    if (!result?.summary) return;
    await navigator.clipboard.writeText(result.summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function handleDownloadSummary() {
    if (!result?.summary) return;
    const safeName = (result.title || "summary")
      .replace(/[^a-z0-9-_]+/gi, "_")
      .slice(0, 50);
    const content = `# ${result.title}\nSource: ${result.url}\nLanguage: ${language}\n\n${result.summary}\n`;
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = `${safeName}.md`;
    link.click();
    URL.revokeObjectURL(objectUrl);
  }

  return (
    <main className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:px-6 sm:py-4">
      <div className="mx-auto max-w-3xl space-y-3">
        <div>
          <h1 className="text-base font-bold text-slate-900">Documents &amp; Web Import</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Upload PDF, DOCX, TXT, or scanned image files, or scrape and summarize any public web
            page in English, Sinhala, or Tamil.
          </p>
        </div>

        <div className="space-y-3">
          {/* Card 1: Document File Upload */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2.5 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sltb-50 text-sltb-700">
                <FileUp className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Upload Document</h2>
                <p className="text-[11px] text-slate-500">
                  Digital &amp; scanned PDFs (OCR), DOCX, TXT, and images
                </p>
              </div>
            </div>

            <form onSubmit={handleFileSubmit} className="space-y-2.5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed px-4 py-3 text-center transition-colors ${
                  dragging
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
                <UploadCloud className="mx-auto mb-1 h-6 w-6 text-sltb-700" />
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
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      English, Sinhala &amp; Tamil supported
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2">
                  <Tag className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    value={uploadTag}
                    onChange={(e) => setUploadTag(e.target.value)}
                    placeholder="Knowledge Base tag (e.g. SLTB, HR, Study)"
                    disabled={uploading}
                    className="w-full bg-transparent text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!selectedFile || uploading}
                  className="flex items-center justify-center gap-2 rounded-xl bg-sltb-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-sltb-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Indexing...
                    </>
                  ) : (
                    "Upload & Save to Knowledge Base"
                  )}
                </button>
              </div>
            </form>

            {uploadStatus && (
              <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{uploadStatus}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadStatus("")}
                  className="rounded p-0.5 text-emerald-600 hover:bg-emerald-100"
                  aria-label="Dismiss message"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {uploadError && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{uploadError}</span>
              </div>
            )}
          </section>

          {/* Card 2: Web Page Summarizer & Importer */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2.5 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sltb-50 text-sltb-700">
                <Link2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Web Page Summarizer &amp; Importer
                </h2>
                <p className="text-[11px] text-slate-500">
                  Summarize any public web page and save it to your Knowledge Base
                </p>
              </div>
            </div>

            <form onSubmit={handleUrlSubmit} className="space-y-2.5">
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://en.wikipedia.org/wiki/..."
                disabled={loading}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-sltb-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sltb-600/20"
              />

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
                <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs">
                  <Globe className="h-3.5 w-3.5 text-slate-500" />
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    disabled={loading}
                    className="w-full bg-transparent font-medium text-slate-800 focus:outline-none"
                  >
                    {LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs">
                  <Tag className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <input
                    type="text"
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                    placeholder="Tag (e.g. Web)"
                    disabled={loading}
                    className="w-full bg-transparent font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !url.trim()}
                  className="flex items-center justify-center gap-2 rounded-xl bg-sltb-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-sltb-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Summarizing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Summarize &amp; Save
                    </>
                  )}
                </button>
              </div>
            </form>

            {error && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}
          </section>
        </div>

        {/* URL Result Card (appears below when a URL is processed) */}
        {result && (
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{result.title}</h3>
                <a
                  href={result.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-sltb-700 hover:underline"
                >
                  {result.url}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {result.imported && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Imported ({result.chunk_count} chunks)
                  </span>
                  <button
                    type="button"
                    onClick={() => onChatWithTag?.(tag.trim() || "Web")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-sltb-700 px-3 py-1 text-xs font-semibold text-white transition hover:bg-sltb-800"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Chat with [{tag.trim() || "Web"}]
                  </button>
                </div>
              )}
            </div>

            {result.summary && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Summary ({language})
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleDownloadSummary}
                      className="flex items-center gap-1 text-xs font-medium text-sltb-700 hover:text-sltb-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download .md
                    </button>
                    <button
                      type="button"
                      onClick={handleCopySummary}
                      className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                  {result.summary}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
