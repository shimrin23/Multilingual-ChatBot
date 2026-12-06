import { useEffect, useRef, useState } from "react";
import {
  AtSign,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Loader2,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";

const SAMPLE_PROMPTS = [
  "Summarize the key points of the uploaded document.",
  "උඩුගත කළ ලේඛනයේ ප්‍රධාන කරුණු සාරාංශ කරන්න.",
  "பதிவேற்றப்பட்ட ஆவணத்தின் முக்கிய அம்சங்களை சுருக்கமாகக் கூறுங்கள்.",
];

function SourceReferences({ sources }) {
  const [expanded, setExpanded] = useState(false);

  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-3 border-t border-slate-200/80 pt-2.5">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex items-center gap-1.5 text-xs font-semibold text-sltb-700 hover:text-sltb-800"
      >
        <FileText className="h-3.5 w-3.5" />
        <span>
          {expanded ? "Hide" : "View"} {sources.length} Document{" "}
          {sources.length === 1 ? "Reference" : "References"}
        </span>
        {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {expanded && (
        <div className="mt-2 space-y-2">
          {sources.map((src) => (
            <div
              key={src.source_number}
              className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                  <span className="rounded bg-sltb-100 px-1.5 py-0.5 text-[11px] text-sltb-800">
                    Source {src.source_number}
                  </span>
                  <span>{src.filename}</span>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                  {src.page_number ? `Page ${src.page_number}` : "N/A"} •{" "}
                  {Math.round(src.similarity * 100)}% match
                </span>
              </div>
              <p className="leading-relaxed text-slate-600">{src.snippet}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ChatWindow({
  messages,
  sending,
  documents,
  selectedTags,
  selectedDocIds,
  onToggleTag,
  onToggleDocId,
  onClearScope,
  onSendMessage,
}) {
  const [question, setQuestion] = useState("");
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [showDocMenu, setShowDocMenu] = useState(false);
  const messagesEndRef = useRef(null);
  const docMenuRef = useRef(null);
  const inputRef = useRef(null);

  const availableTags = [...new Set(documents.map((d) => d.tag).filter(Boolean))];
  const hasScope = selectedTags.length > 0 || selectedDocIds.length > 0;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (docMenuRef.current && !docMenuRef.current.contains(e.target)) {
        setShowDocMenu(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function submitQuestion(text) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setShowDocMenu(false);
    setQuestion("");
    onSendMessage(trimmed);
  }

  function handleSubmit(e) {
    e.preventDefault();
    submitQuestion(question);
  }

  function handleInputChange(e) {
    const val = e.target.value;
    setQuestion(val);
    if (val.endsWith("@")) {
      setShowDocMenu(true);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Escape" && showDocMenu) {
      setShowDocMenu(false);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitQuestion(question);
    }
  }

  function handleSelectTagFromMenu(tag) {
    onToggleTag(tag);
    if (question.endsWith("@")) {
      setQuestion((prev) => prev.slice(0, -1));
    }
    inputRef.current?.focus();
  }

  function handleSelectDocFromMenu(docId) {
    onToggleDocId(docId);
    if (question.endsWith("@")) {
      setQuestion((prev) => prev.slice(0, -1));
    }
    inputRef.current?.focus();
  }

  async function handleCopy(text, idx) {
    await navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col bg-slate-50">
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 ? (
          <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-sltb-50 text-sltb-700">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Ask Your Knowledge Base
            </h2>

            <div className="mt-5 space-y-2 text-left">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Try a sample question
              </p>
              {SAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => submitQuestion(prompt)}
                  className="block w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition hover:border-sltb-600/40 hover:bg-sltb-50/50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.role === "assistant" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sltb-700 text-white">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`rounded-2xl px-4 py-3 shadow-sm ${
                    msg.role === "user"
                      ? "max-w-[80%] bg-sltb-700 text-white"
                      : msg.isError
                      ? "w-full border border-red-200 bg-red-50 text-red-900"
                      : "w-full border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-4">
                    <span
                      className={`text-[11px] font-semibold ${
                        msg.role === "user" ? "text-sltb-100" : "text-slate-400"
                      }`}
                    >
                      {msg.role === "user" ? "You" : "Document Assistant"}
                    </span>
                    {msg.role === "assistant" && !msg.isError && (
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.text, idx)}
                        className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-600"
                        title="Copy answer"
                      >
                        {copiedIdx === idx ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="whitespace-pre-wrap text-sm leading-relaxed">{msg.text}</div>
                  {msg.role === "assistant" && <SourceReferences sources={msg.sources} />}
                </div>

                {msg.role === "user" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sltb-700 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                  <Loader2 className="h-4 w-4 animate-spin text-sltb-700" />
                  Searching your documents and generating answer...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6"
      >
        <div ref={docMenuRef} className="relative mx-auto max-w-3xl">
          {/* Floating @ Knowledge Bases + Indexed Documents Picker Popover */}
          {showDocMenu && (
            <div className="absolute bottom-full left-0 z-20 mb-2 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
              <div className="mb-1.5 flex items-center justify-between px-2 py-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Mention Knowledge Base or Document
                </span>
                {hasScope && (
                  <button
                    type="button"
                    onClick={onClearScope}
                    className="text-[11px] font-semibold text-sltb-700 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>

              {documents.length === 0 ? (
                <p className="px-2 py-2 text-xs text-slate-500">
                  No documents yet. Upload a document on the left.
                </p>
              ) : (
                <div className="max-h-64 space-y-3 overflow-y-auto">
                  {availableTags.length > 0 && (
                    <div>
                      <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Knowledge Bases
                      </p>
                      <ul className="space-y-1">
                        {availableTags.map((tag) => {
                          const isSelected = selectedTags.includes(tag);
                          const count = documents.filter((d) => d.tag === tag).length;
                          return (
                            <li key={tag}>
                              <button
                                type="button"
                                onClick={() => handleSelectTagFromMenu(tag)}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                                  isSelected
                                    ? "bg-sltb-50 text-sltb-800"
                                    : "text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                <span className="flex items-center gap-2">
                                  <span
                                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                      isSelected
                                        ? "border-sltb-700 bg-sltb-700 text-white"
                                        : "border-slate-300 bg-white"
                                    }`}
                                  >
                                    {isSelected && <Check className="h-3 w-3" />}
                                  </span>
                                  @{tag}
                                </span>
                                <span className="text-[11px] text-slate-400">{count} files</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  <div>
                    <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Indexed Documents
                    </p>
                    <ul className="space-y-1">
                      {documents.map((doc) => {
                        const isSelected = selectedDocIds.includes(doc.id);
                        return (
                          <li key={doc.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectDocFromMenu(doc.id)}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                                isSelected
                                  ? "bg-sltb-50 text-sltb-800"
                                  : "text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                    isSelected
                                      ? "border-sltb-700 bg-sltb-700 text-white"
                                      : "border-slate-300 bg-white"
                                  }`}
                                >
                                  {isSelected && <Check className="h-3 w-3" />}
                                </span>
                                <span className="truncate" title={doc.filename}>
                                  {doc.filename}
                                </span>
                              </span>
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-500">
                                {doc.file_type}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Selected @KnowledgeBase and @Document Chips */}
          {hasScope && (
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              {selectedTags.map((tag) => (
                <span
                  key={`tag-${tag}`}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-600/20"
                >
                  <span>@{tag}</span>
                  <button
                    type="button"
                    onClick={() => onToggleTag(tag)}
                    className="shrink-0 rounded-full p-0.5 hover:bg-amber-100"
                    aria-label={`Remove ${tag}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {selectedDocIds.map((docId) => {
                const doc = documents.find((d) => d.id === docId);
                if (!doc) return null;
                return (
                  <span
                    key={`doc-${docId}`}
                    className="inline-flex max-w-[220px] items-center gap-1 rounded-full bg-sltb-50 px-2.5 py-1 text-xs font-semibold text-sltb-800 ring-1 ring-sltb-600/20"
                  >
                    <span className="truncate">@{doc.filename}</span>
                    <button
                      type="button"
                      onClick={() => onToggleDocId(docId)}
                      className="shrink-0 rounded-full p-0.5 hover:bg-sltb-100"
                      aria-label={`Remove ${doc.filename}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setShowDocMenu((prev) => !prev)}
              disabled={sending}
              title="Select Knowledge Bases or Documents (@)"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
                showDocMenu || hasScope
                  ? "border-sltb-600 bg-sltb-50 text-sltb-700"
                  : "border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              <AtSign className="h-4 w-4" />
            </button>

            <textarea
              ref={inputRef}
              rows={1}
              value={question}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question or press @ to select documents... (EN / සිං / தமி)"
              disabled={sending}
              className="max-h-36 flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:border-sltb-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sltb-600/20"
            />

            <button
              type="submit"
              disabled={!question.trim() || sending}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-sltb-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-sltb-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </div>
      </form>
    </main>
  );
}
