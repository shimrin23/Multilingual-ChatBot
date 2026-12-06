import { useState } from "react";
import {
  AlertCircle,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Sparkles,
  Workflow,
} from "lucide-react";

const LANGUAGES = ["English", "Sinhala", "Tamil"];

export default function AutomationPage({ onIngestUrl }) {
  const [url, setUrl] = useState("");
  const [language, setLanguage] = useState("English");
  const [summarize, setSummarize] = useState(true);
  const [importToKb, setImportToKb] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e) {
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
        summarize,
        importToKb,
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

  return (
    <main className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Automation &amp; Alerts</h1>
          <p className="mt-1 text-sm text-slate-500">
            Summarize or import web pages directly into your Knowledge Base, and manage n8n
            automation workflows.
          </p>
        </div>

        {/* Web Page Summarizer & Importer */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sltb-50 text-sltb-700">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Web Page Summarizer &amp; Importer
              </h2>
              <p className="text-xs text-slate-500">
                Fetch any public web page, summarize it in English, Sinhala, or Tamil, and save it
                for chat.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://en.wikipedia.org/wiki/..."
                disabled={loading}
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:border-sltb-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sltb-600/20"
              />

              <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm">
                <Globe className="h-4 w-4 text-slate-500" />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  disabled={loading}
                  className="bg-transparent font-medium text-slate-800 focus:outline-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-700">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={summarize}
                    onChange={(e) => setSummarize(e.target.checked)}
                    disabled={loading}
                    className="h-4 w-4 rounded border-slate-300 text-sltb-700 focus:ring-sltb-600"
                  />
                  Generate AI Summary
                </label>

                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={importToKb}
                    onChange={(e) => setImportToKb(e.target.checked)}
                    disabled={loading}
                    className="h-4 w-4 rounded border-slate-300 text-sltb-700 focus:ring-sltb-600"
                  />
                  Import to Knowledge Base (for Chat)
                </label>
              </div>

              <button
                type="submit"
                disabled={loading || !url.trim() || (!summarize && !importToKb)}
                className="flex items-center gap-2 rounded-xl bg-sltb-700 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-sltb-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing URL...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Run URL Action
                  </>
                )}
              </button>
            </div>
          </form>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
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
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Imported ({result.chunk_count} chunks)
                  </span>
                )}
              </div>

              {result.summary && (
                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Summary ({language})
                    </span>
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
                  <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                    {result.summary}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* n8n Automation & Alerts Hub */}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Workflow className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">n8n Workflow Studio</h2>
                <p className="text-xs text-slate-500">Runs locally in Docker on port 5678</p>
              </div>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-slate-600">
              Build scheduled web monitors, Google Drive / email auto-ingestion, or Telegram &amp;
              WhatsApp bots connected to your FastAPI RAG endpoints.
            </p>
            <a
              href="http://localhost:5678"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
            >
              Open n8n Editor
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <BellRing className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Connected API Endpoints</h2>
                <p className="text-xs text-slate-500">Call from n8n via host.docker.internal:8000</p>
              </div>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                  POST /documents/upload
                </code>{" "}
                — Auto-index files
              </li>
              <li>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                  POST /documents/url
                </code>{" "}
                — Summarize &amp; import URLs
              </li>
              <li>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                  POST /chat
                </code>{" "}
                — Multilingual RAG answers
              </li>
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
