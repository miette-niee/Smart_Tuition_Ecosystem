"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Bot, Loader2, Paperclip, Send, User } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { askAdminAssistantAction } from "@/services/actions/adminAssistant";
import type { AiChatMessage } from "@/services/ai/adminAssistant";
import { adminAiMarkdownComponents } from "@/components/feature/adminAiMarkdown";
import { controlClasses } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import type { AiModelId } from "@/lib/ai-models";
import { ComposerHint, useSubmitOnEnter } from "@/components/ui/ComposerHint";
import { FILL_REMAINING_CLASSES } from "@/components/layout/fillRemaining";
import { useToast } from "@/components/ui/Toast";
import { MAX_ATTACHMENTS } from "@/lib/attachment-limits";
import { StagedFileTile } from "@/components/feature/StagedFileTile";

const ACCEPTED_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp"];
const MAX_FILE_BYTES = 4 * 1024 * 1024;

const SUGGESTION_POOL = [
  "How much is currently outstanding in fees?",
  "Which active students haven't been billed this period?",
  "Who has taken the most leave/MC this year?",
  "Are there any pending class change requests?",
  "How many replacement classes are awaiting sign-off?",
  "Which invoices are overdue right now?",
  "How many active students do we have?",
  "Are there any accounts awaiting approval?",
];

const MONEY_SUGGESTIONS = new Set([
  "How much is currently outstanding in fees?",
  "Which active students haven't been billed this period?",
  "Which invoices are overdue right now?",
]);

function pickRandomSuggestions(count: number, pool: string[]): string[] {
  const remaining = [...pool];
  const picked: string[] = [];
  for (let i = 0; i < count && remaining.length > 0; i++) {
    picked.push(remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0]);
  }
  return picked;
}

interface DisplayMessage extends AiChatMessage {
  error?: boolean;
  costUsd?: number;
  modelUsed?: AiModelId;
  attachmentNames?: string[];
}

interface StoredChatState {
  conversationId: string | null;
  messages: DisplayMessage[];
}

const STORAGE_KEY = "admin-ai-assistant-chat";

function loadStoredChatState(): StoredChatState | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredChatState) : null;
  } catch {
    return null;
  }
}

export function AdminAiAssistantChat({ moneyTopicsBlocked = false }: { moneyTopicsBlocked?: boolean }) {
  const suggestionPool = useMemo(
    () => (moneyTopicsBlocked ? SUGGESTION_POOL.filter((s) => !MONEY_SUGGESTIONS.has(s)) : SUGGESTION_POOL),
    [moneyTopicsBlocked],
  );
  const [suggestions, setSuggestions] = useState<string[]>(() => suggestionPool.slice(0, 3));
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const toast = useToast();
  const handleKeyDown = useSubmitOnEnter(formRef, input.trim().length > 0 && !pending);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    const stored = loadStoredChatState();
    if (stored) {
      setMessages(stored.messages);
      setConversationId(stored.conversationId);
    } else {
      setSuggestions(pickRandomSuggestions(3, suggestionPool));
    }
    setHydrated(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [suggestionPool]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ conversationId, messages }));
    } catch {
    }
  }, [hydrated, conversationId, messages]);

  function scrollToBottom() {
    requestAnimationFrame(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    });
  }

  function addFiles(picked: FileList | null) {
    if (!picked?.length) return;
    const room = MAX_ATTACHMENTS - files.length;
    if (room <= 0) {
      toast(`You can attach at most ${MAX_ATTACHMENTS} files.`, "error");
      return;
    }
    const accepted: File[] = [];
    for (const file of Array.from(picked).slice(0, room)) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        toast(`${file.name}: only PDFs and images can be read.`, "error");
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        toast(`${file.name} is too large — 4MB max.`, "error");
        continue;
      }
      accepted.push(file);
    }
    if (accepted.length) setFiles((prev) => [...prev, ...accepted]);
  }

  async function encode(file: File): Promise<{ fileName: string; mediaType: string; data: string }> {
    const buffer = await file.arrayBuffer();
    let binary = "";
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return { fileName: file.name, mediaType: file.type, data: btoa(binary) };
  }

  function send(question: string) {
    const trimmed = question.trim();
    if ((!trimmed && files.length === 0) || pending) return;

    const staged = files;
    const shown = trimmed || `[${staged.map((f) => f.name).join(", ")}]`;
    const history = messages.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
    setMessages((prev) => [
      ...prev,
      { role: "user", content: shown, attachmentNames: staged.map((f) => f.name) },
    ]);
    setInput("");
    setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
    scrollToBottom();

    startTransition(async () => {
      const encoded = await Promise.all(staged.map(encode));
      const result = await askAdminAssistantAction(conversationId, history, trimmed, encoded);
      if (result.ok) setConversationId(result.conversationId);
      setMessages((prev) => [
        ...prev,
        result.ok
          ? { role: "assistant", content: result.reply, costUsd: result.costUsd, modelUsed: result.model }
          : { role: "assistant", content: result.error, error: true },
      ]);
      scrollToBottom();
    });
  }

  return (
    <div
      className={cn(FILL_REMAINING_CLASSES, "flex min-h-[420px] flex-col rounded-lg border border-border bg-bg")}
    >
      <div ref={listRef} className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <Bot className="h-8 w-8 text-secondary" aria-hidden />
            <p className="text-sm font-medium text-primary">Ask about anything in the system</p>
            <div className="flex flex-wrap justify-center gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-secondary hover:bg-bg hover:text-primary"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {messages.map((m, i) => (
              <div key={i} className={cn("flex gap-2.5", m.role === "user" && "flex-row-reverse")}>
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    m.role === "user" ? "bg-action text-action-text" : "bg-surface text-secondary",
                  )}
                >
                  {m.role === "user" ? <User className="h-4 w-4" aria-hidden /> : <Bot className="h-4 w-4" aria-hidden />}
                </div>
                <div className="flex min-w-0 max-w-[50%] flex-col gap-1">
                  <div
                    className={cn(
                      "overflow-hidden rounded-lg px-3.5 py-2.5 text-sm break-words",
                      m.role === "user" && "whitespace-pre-wrap bg-action text-action-text",
                      m.role !== "user" &&
                        (m.error
                          ? "whitespace-pre-wrap border border-error/25 bg-error-surface text-error"
                          : "bg-surface text-primary"),
                    )}
                  >
                    {m.attachmentNames && m.attachmentNames.length > 0 && (
                      <p className="mb-1 flex items-center gap-1 text-[11px] opacity-80">
                        <Paperclip className="h-3 w-3 shrink-0" aria-hidden />
                        {m.attachmentNames.join(", ")}
                      </p>
                    )}
                    {m.role === "user" || m.error ? (
                      m.content
                    ) : (
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={adminAiMarkdownComponents}>
                        {m.content}
                      </ReactMarkdown>
                    )}
                  </div>
                  {!m.error && m.role !== "user" && typeof m.costUsd === "number" && (
                    <div className="text-right text-[10px] text-secondary/70">
                      {m.modelUsed} · ${m.costUsd < 0.0001 ? "<0.0001" : m.costUsd.toFixed(4)}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {pending && (
              <div className="flex gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-secondary">
                  <Bot className="h-4 w-4" aria-hidden />
                </div>
                <div
                  role="status"
                  aria-label="Assistant is typing"
                  className="flex items-center gap-1.5 rounded-lg bg-surface px-3.5 py-3.5"
                >
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary" />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <form
        ref={formRef}
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t border-border p-3"
      >
        {files.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {files.map((file, index) => (
              <StagedFileTile
                key={`${file.name}-${index}`}
                file={file}
                size="sm"
                onRemove={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
              />
            ))}
          </div>
        )}
        <div className="relative">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question"
            aria-label="Ask a question"
            rows={3}
            disabled={pending}
            className={cn(controlClasses, "h-auto resize-none py-2 pr-24 leading-relaxed")}
          />
          <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_TYPES.join(",")}
              onChange={(e) => addFiles(e.target.files)}
              className="hidden"
              id="ai-attach"
            />
            <label
              htmlFor="ai-attach"
              title="Attach a PDF or image for the assistant to read"
              className={cn(
                "flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-surface",
                pending && "pointer-events-none text-secondary/50",
              )}
            >
              <Paperclip className="h-4 w-4" aria-hidden />
              <span className="sr-only">Attach files</span>
            </label>
            <button
              type="submit"
              disabled={pending || (!input.trim() && files.length === 0)}
              aria-label="Send"
              className="flex h-8 w-8 items-center justify-center rounded-full text-primary disabled:text-secondary/50"
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Send className="h-4 w-4" aria-hidden />
              )}
            </button>
          </div>
        </div>
        <ComposerHint className="mt-1" />
      </form>
    </div>
  );
}
