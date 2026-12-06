import { useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Globe,
  Loader2,
  Menu,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
} from "lucide-react";

const LANGUAGES = ["Auto", "English", "Sinhala", "Tamil"];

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
  setMessages,
  selectedTags,
  onClearTags,
  onSend,
  health,
  onOpenSidebar,
}) {
  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState("Auto");
  const [sending, setSending] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function submitQuestion(text) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setQuestion("");
    setSending(true);

    try {
      const data = await onSend({ question: trimmed, language, tags: selectedTags });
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
      setSending(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    submitQuestion(question);
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitQuestion(question);
    }
  }

  async function handleCopy(text, idx) {
    await navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  }

  const systemOk = health?.status === "ok";

  return (
    <main className="flex min-h-0 flex-1 flex-col bg-slate-50">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenSidebar}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Open documents sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sltb-700 text-white shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>

          <div>
            <h1 className="text-base font-bold text-slate-900">
              Multilingual Document Assistant
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  health === null
                    ? "bg-slate-300"
                    : systemOk
                    ? "bg-emerald-500"
                    : "bg-amber-500"
                }`}
              />
              <span>
                {health === null
                  ? "Checking services..."
                  : systemOk
                  ? "PostgreSQL & Ollama Connected"
                  : "Service degraded — check /health"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
            <Tag className="h-3.5 w-3.5 text-sltb-700" />
            <span className="font-semibold text-slate-700">
              {selectedTags.length === 0
                ? "All Knowledge Bases"
                : selectedTags.join(", ")}
            </span>
            {selectedTags.length > 0 && (
              <button
                type="button"
                onClick={onClearTags}
                className="ml-1 text-[11px] font-semibold text-sltb-700 hover:underline"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
            <Globe className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden text-slate-600 sm:inline">Reply:</span>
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
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Chat
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        {messages.length === 0 ? (
          <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-sltb-50 text-sltb-700">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Ask About Your Documents
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Upload any PDF, DOCX, TXT, or scanned image on the left, then ask questions in{" "}
              <strong className="text-slate-700">English</strong>,{" "}
              <strong className="text-slate-700">සිංහල</strong>, or{" "}
              <strong className="text-slate-700">தமிழ்</strong>.
            </p>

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
        <div className="mx-auto flex max-w-3xl items-end gap-2.5">
          <textarea
            rows={1}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question in English, සිංහල, or தமிழ்... (Enter to send, Shift+Enter for new line)"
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
      </form>
    </main>
  );
}
