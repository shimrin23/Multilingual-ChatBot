import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  BellRing,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  Trash2,
  Workflow,
} from "lucide-react";
import { clearLogs, createLog, fetchLogs } from "../api";

export default function AutomationHubPage() {
  const [webhookUrl, setWebhookUrl] = useState("");
  const [payloadText, setPayloadText] = useState('{\n  "event": "manual_trigger"\n}');
  const [triggering, setTriggering] = useState(false);
  const [triggerResult, setTriggerResult] = useState(null);
  const [triggerError, setTriggerError] = useState("");

  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  async function loadLogs() {
    setLoadingLogs(true);
    try {
      const data = await fetchLogs();
      setLogs(data);
    } catch (err) {
      console.error("Failed to load pipeline logs:", err);
    } finally {
      setLoadingLogs(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, []);

  async function handleTriggerWebhook(e) {
    e.preventDefault();
    const trimmed = webhookUrl.trim();
    if (!trimmed || triggering) return;

    setTriggering(true);
    setTriggerError("");
    setTriggerResult(null);

    try {
      const parsedBody = payloadText.trim() ? JSON.parse(payloadText) : {};
      const res = await fetch(trimmed, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsedBody),
      });
      const text = await res.text();
      setTriggerResult({
        status: res.status,
        ok: res.ok,
        body: text.slice(0, 500),
      });

      await createLog({
        event_type: "webhook_trigger",
        source: trimmed,
        status: res.ok ? "success" : "error",
        details: `HTTP ${res.status}`,
      });
      await loadLogs();
    } catch (err) {
      setTriggerError(err.message);
      await createLog({
        event_type: "webhook_trigger",
        source: trimmed,
        status: "error",
        details: err.message,
      }).catch(() => {});
      await loadLogs();
    } finally {
      setTriggering(false);
    }
  }

  async function handleClearLogs() {
    await clearLogs();
    setLogs([]);
  }

  return (
    <main className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Automation Hub</h1>
          <p className="mt-1 text-sm text-slate-500">
            Control n8n background triggers, test webhooks, and audit ingestion pipeline logs.
          </p>
        </div>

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
                  POST /logs
                </code>{" "}
                — Record n8n workflow events
              </li>
            </ul>
          </div>
        </section>

        {/* Webhook Trigger Tester */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sltb-50 text-sltb-700">
              <Play className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Trigger n8n Webhook</h2>
              <p className="text-xs text-slate-500">
                Fire a manual POST request to any n8n Webhook node URL.
              </p>
            </div>
          </div>

          <form onSubmit={handleTriggerWebhook} className="space-y-3">
            <input
              type="url"
              required
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="http://localhost:5678/webhook-test/your-workflow"
              disabled={triggering}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-sltb-600 focus:bg-white focus:outline-none"
            />
            <textarea
              rows={3}
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              disabled={triggering}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-800 focus:border-sltb-600 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={triggering || !webhookUrl.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sltb-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-sltb-800 disabled:opacity-50"
            >
              {triggering ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Triggering...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Send Trigger
                </>
              )}
            </button>
          </form>

          {triggerError && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{triggerError}</span>
            </div>
          )}

          {triggerResult && (
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-800">
                <CheckCircle2
                  className={`h-4 w-4 ${triggerResult.ok ? "text-emerald-600" : "text-amber-600"}`}
                />
                <span>HTTP {triggerResult.status}</span>
              </div>
              {triggerResult.body && (
                <pre className="overflow-x-auto whitespace-pre-wrap text-[11px] text-slate-600">
                  {triggerResult.body}
                </pre>
              )}
            </div>
          )}
        </section>

        {/* Live Pipeline Audit Logs */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-sltb-700">
                <Activity className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Pipeline Audit Logs</h2>
                <p className="text-xs text-slate-500">
                  Recent file uploads, URL imports, deletions, and webhook runs
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadLogs}
                disabled={loadingLogs}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingLogs ? "animate-spin" : ""}`} />
                Refresh
              </button>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearLogs}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {loadingLogs ? (
            <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading audit logs...
            </div>
          ) : logs.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
              No pipeline events recorded yet. Upload a document, import a URL, or trigger a
              webhook to see live logs here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="pb-2 pr-3 font-semibold">Event</th>
                    <th className="pb-2 pr-3 font-semibold">Status</th>
                    <th className="pb-2 pr-3 font-semibold">Source</th>
                    <th className="pb-2 pr-3 font-semibold">Details</th>
                    <th className="pb-2 font-semibold">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                          {log.event_type}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            log.status === "success"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="max-w-[200px] truncate py-2.5 pr-3 font-medium text-slate-800" title={log.source}>
                        {log.source}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{log.details || "—"}</td>
                      <td className="whitespace-nowrap py-2.5 text-slate-400">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
