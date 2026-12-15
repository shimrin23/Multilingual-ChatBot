const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function handleResponse(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return handleResponse(res);
}

export async function fetchDocuments() {
  const res = await fetch(`${API_BASE}/documents`);
  return handleResponse(res);
}

export async function uploadDocument(file, tag = "General") {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("tag", tag || "General");
  const res = await fetch(`${API_BASE}/documents/upload`, {
    method: "POST",
    body: formData,
  });
  return handleResponse(res);
}

export async function deleteDocument(documentId) {
  const res = await fetch(`${API_BASE}/documents/${documentId}`, {
    method: "DELETE",
  });
  return handleResponse(res);
}

export async function sendChatMessage({
  question,
  language,
  tags = [],
  documentIds = [],
  topK = 5,
}) {
  const payload = {
    question,
    top_k: topK,
    language: language === "Auto" ? null : language,
    tags: tags.length > 0 ? tags : null,
    document_ids: documentIds.length > 0 ? documentIds : null,
  };
  const res = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function ingestOrSummarizeUrl({
  url,
  language = "English",
  tag = "Web",
  summarize = true,
  importToKb = true,
}) {
  const res = await fetch(`${API_BASE}/documents/url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url,
      language,
      tag: tag || "Web",
      summarize,
      import_to_kb: importToKb,
    }),
  });
  return handleResponse(res);
}

export async function fetchLogs(limit = 50) {
  const res = await fetch(`${API_BASE}/logs?limit=${limit}`);
  return handleResponse(res);
}

export async function createLog(payload) {
  const res = await fetch(`${API_BASE}/logs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function clearLogs() {
  const res = await fetch(`${API_BASE}/logs`, { method: "DELETE" });
  return handleResponse(res);
}

export async function fetchPipelines() {
  const res = await fetch(`${API_BASE}/pipelines`);
  return handleResponse(res);
}

export async function createPipeline(payload) {
  const res = await fetch(`${API_BASE}/pipelines`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function updatePipeline(pipelineId, payload) {
  const res = await fetch(`${API_BASE}/pipelines/${pipelineId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function deletePipeline(pipelineId) {
  const res = await fetch(`${API_BASE}/pipelines/${pipelineId}`, {
    method: "DELETE",
  });
  return handleResponse(res);
}

export async function triggerPipeline(pipelineId, payload = {}) {
  const res = await fetch(`${API_BASE}/pipelines/${pipelineId}/trigger`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ payload }),
  });
  return handleResponse(res);
}
