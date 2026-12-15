import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  Workflow,
  X,
} from "lucide-react";
import {
  clearLogs,
  createPipeline,
  deletePipeline,
  fetchLogs,
  fetchPipelines,
  triggerPipeline,
  updatePipeline,
} from "../api";

export default function AutomationHubPage() {
  const [pipelines, setPipelines] = useState([]);
  const [loadingPipelines, setLoadingPipelines] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [webhookInput, setWebhookInput] = useState("");
  const [runningId, setRunningId] = useState(null);
  const [pipelineFeedback, setPipelineFeedback] = useState(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newLabel, setNewLabel] = useState("Run Now");
  const [newWebhook, setNewWebhook] = useState("");

  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [showAllLogs, setShowAllLogs] = useState(false);

  const visibleLogs = showAllLogs ? logs : logs.slice(0, 5);

  async function loadAll() {
    setLoadingPipelines(true);
    setLoadingLogs(true);
    try {
      const [pipes, logRows] = await Promise.all([fetchPipelines(), fetchLogs()]);
      setPipelines(pipes);
      setLogs(logRows);
    } catch (err) {
      console.error("Failed to load automation data:", err);
    } finally {
      setLoadingPipelines(false);
      setLoadingLogs(false);
    }
  }

  async function loadLogs() {
    setLoadingLogs(true);
    try {
      setLogs(await fetchLogs());
    } finally {
      setLoadingLogs(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleToggleActive(pipe) {
    const updated = await updatePipeline(pipe.id, { is_active: !pipe.is_active });
    setPipelines((prev) => prev.map((p) => (p.id === pipe.id ? updated : p)));
  }

  function startEditing(pipe) {
    if (editingId === pipe.id) {
      setEditingId(null);
      return;
    }
    setEditingId(pipe.id);
    setWebhookInput(pipe.webhook_url || "");
  }

  async function handleSaveWebhook(pipeId) {
    const updated = await updatePipeline(pipeId, { webhook_url: webhookInput });
    setPipelines((prev) => prev.map((p) => (p.id === pipeId ? updated : p)));
    setEditingId(null);
  }

  async function handleTrigger(pipe) {
    setRunningId(pipe.id);
    setPipelineFeedback(null);
    try {
      const res = await triggerPipeline(pipe.id, { pipeline: pipe.name });
      setPipelineFeedback({
        ok: res.ok,
        text: `${pipe.name}: HTTP ${res.status}`,
      });
    } catch (err) {
      setPipelineFeedback({ ok: false, text: `${pipe.name}: ${err.message}` });
    } finally {
      setRunningId(null);
      await loadLogs();
    }
  }

  async function handleAddPipeline(e) {
    e.preventDefault();
    if (!newName.trim() || !newDesc.trim()) return;
    const created = await createPipeline({
      name: newName,
      description: newDesc,
      action_label: newLabel || "Run Now",
      webhook_url: newWebhook || null,
      is_active: true,
    });
    setPipelines((prev) => [...prev, created]);
    setNewName("");
    setNewDesc("");
    setNewLabel("Run Now");
    setNewWebhook("");
    setShowAddForm(false);
  }

  async function handleDeletePipeline(pipeId) {
    await deletePipeline(pipeId);
    setPipelines((prev) => prev.filter((p) => p.id !== pipeId));
  }

  async function handleClearLogs() {
    await clearLogs();
    setLogs([]);
  }

  return (
    <main className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6">
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <h1 className="text-base font-bold text-slate-900">Automation Hub</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage connected n8n pipelines, trigger workflows, and monitor audit logs.
          </p>
        </div>

        {/* n8n Workflow Studio Banner */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Workflow className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">n8n Workflow Studio</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Build scheduled web monitors, auto-ingestion, or Telegram bots locally.
              </p>
            </div>
          </div>

          <a
            href="http://localhost:5678"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-sltb-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-sltb-800"
          >
            Open n8n Editor
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </section>

        {/* Connected n8n Pipelines */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Connected n8n Pipelines</h2>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {showAddForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {showAddForm ? "Cancel" : "Add Pipeline"}
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddPipeline}
              className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Pipeline name (e.g. Daily News Sync)"
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs focus:border-sltb-600 focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Button label (e.g. Sync Now)"
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs focus:border-sltb-600 focus:bg-white focus:outline-none"
                />
              </div>
              <input
                type="text"
                required
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short description"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs focus:border-sltb-600 focus:bg-white focus:outline-none"
              />
              <input
                type="url"
                value={newWebhook}
                onChange={(e) => setNewWebhook(e.target.value)}
                placeholder="n8n Webhook URL (optional, e.g. http://localhost:5678/webhook/...)"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs focus:border-sltb-600 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-sltb-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sltb-800"
              >
                Save Pipeline Card
              </button>
            </form>
          )}

          {pipelineFeedback && (
            <div
              className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                pipelineFeedback.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              <span className="flex items-center gap-2">
                {pipelineFeedback.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                {pipelineFeedback.text}
              </span>
              <button type="button" onClick={() => setPipelineFeedback(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {loadingPipelines ? (
            <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading pipelines...
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              {pipelines.map((pipe) => (
                <div
                  key={pipe.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900">{pipe.name}</h3>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(pipe)}
                        title="Toggle Active / Paused"
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          pipe.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {pipe.is_active ? "Active" : "Paused"}
                      </button>
                    </div>

                    <p className="text-[11px] leading-relaxed text-slate-500">
                      {pipe.description}
                    </p>

                    {editingId === pipe.id && (
                      <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                        <input
                          type="url"
                          value={webhookInput}
                          onChange={(e) => setWebhookInput(e.target.value)}
                          placeholder="http://localhost:5678/webhook/..."
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-[11px] focus:border-sltb-600 focus:outline-none"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveWebhook(pipe.id)}
                            className="rounded bg-sltb-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sltb-800"
                          >
                            Save URL
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePipeline(pipe.id)}
                            className="text-[11px] text-red-600 hover:underline"
                          >
                            Delete card
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleTrigger(pipe)}
                      disabled={runningId === pipe.id}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50"
                    >
                      {runningId === pipe.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3 text-sltb-700" />
                      )}
                      {pipe.action_label}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditing(pipe)}
                      title="Configure Webhook URL"
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                    >
                      <Settings className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live Pipeline Audit Logs */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-sltb-700">
                <Activity className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Pipeline Audit Logs</h2>
                <p className="text-xs text-slate-500">
                  Recent file uploads, URL imports, deletions, and pipeline triggers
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
              pipeline to see live logs here.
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
                  {visibleLogs.map((log) => (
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
                      <td
                        className="max-w-[200px] truncate py-2.5 pr-3 font-medium text-slate-800"
                        title={log.source}
                      >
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

              {logs.length > 5 && (
                <div className="mt-3 flex justify-center border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAllLogs((prev) => !prev)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    {showAllLogs ? "Show less" : `More (${logs.length - 5} older)`}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
