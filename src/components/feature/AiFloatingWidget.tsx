"use client";

import { useRef, useState, useTransition } from "react";
import { Bot, Loader2, Send, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { askAdminAssistantAction } from "@/services/actions/adminAssistant";
import type { AiChatMessage } from "@/services/ai/adminAssistant";
import { adminAiMarkdownComponents } from "@/components/feature/adminAiMarkdown";
import { cn } from "@/lib/cn";

interface DisplayMessage extends AiChatMessage {
  error?: boolean;
  greeting?: boolean;
}

/** The always-available floating counterpart to the full /admin/ai-assistant
 * page — same backend action, same guardrails, a shorter conversation meant
 * for a quick question without leaving the current page. */
export function AiFloatingWidget({
  userName,
  moneyTopicsBlocked,
}: {
  userName: string;
  moneyTopicsBlocked: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const firstName = userName.trim().split(/\s+/)[0] || userName;

  function openWidget() {
    setOpen(true);
    setMessages((prev) =>
      prev.length > 0
        ? prev
        : [{ role: "assistant", content: `Hi ${firstName}, how can I help you today?`, greeting: true }],
    );
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    });
  }

  function send(question: string) {
    const trimmed = question.trim();
    if (!trimmed || pending) return;

    const history = messages
      .filter((m) => !m.error && !m.greeting)
      .map(({ role, content }) => ({ role, content }));
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    scrollToBottom();

    startTransition(async () => {
      const result = await askAdminAssistantAction(conversationId, history, trimmed);
      if (result.ok) setConversationId(result.conversationId);
      setMessages((prev) => [
        ...prev,
        result.ok
          ? { role: "assistant", content: result.reply }
          : { role: "assistant", content: result.error, error: true },
      ]);
      scrollToBottom();
    });
  }

  return (
    <>
      <style>{":root { --fab-stack: 4.25rem; }"}</style>
      {open && (
        <div className="fixed right-6 bottom-[calc(6rem+var(--tabbar-h,0px))] z-50 flex h-[520px] w-[380px] max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-xl border border-border bg-bg shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-header px-4 py-4">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
              <div>
                <p className="text-sm font-medium text-primary">AI Assistant</p>
                {moneyTopicsBlocked && (
                  <p className="text-xs text-secondary">Billing and payroll aren&apos;t covered here.</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat panel"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-error-surface hover:text-error"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto p-3">
            <div className="flex flex-col gap-4">
              {messages.map((m, i) => (
                <div key={i} className={cn("flex gap-2", m.role === "user" && "flex-row-reverse")}>
                  {m.role !== "user" && (
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-secondary">
                      <Bot className="h-3.5 w-3.5" aria-hidden />
                    </div>
                  )}
                  <div
                    className={cn(
                      "max-w-[85%] overflow-hidden rounded-lg px-3 py-2 text-sm break-words",
                      m.role === "user"
                        ? "whitespace-pre-wrap bg-action text-action-text"
                        : m.error
                          ? "whitespace-pre-wrap border border-error/25 bg-error-surface text-error"
                          : "bg-surface text-primary",
                    )}
                  >
                    {m.role === "user" || m.error ? (
                      m.content
                    ) : (
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={adminAiMarkdownComponents}>
                        {m.content}
                      </ReactMarkdown>
                    )}
                  </div>
                </div>
              ))}
              {pending && (
                <div className="flex gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-secondary">
                    <Bot className="h-3.5 w-3.5" aria-hidden />
                  </div>
                  <div
                    role="status"
                    aria-label="Assistant is typing"
                    className="flex items-center gap-1.5 rounded-lg bg-surface px-3 py-3"
                  >
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-secondary" />
                  </div>
                </div>
              )}
            </div>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2 border-t border-border p-2.5"
          >
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  send(input);
                }
              }}
              placeholder="Ask a question…"
              aria-label="Ask a question"
              rows={1}
              disabled={pending}
              className="flex-1 resize-none rounded-lg border border-border bg-field px-3 py-2 text-sm text-primary disabled:bg-header disabled:text-secondary"
            />
            <button
              type="submit"
              disabled={pending || !input.trim()}
              aria-label="Send"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-action text-action-text disabled:bg-border disabled:text-secondary"
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Send className="h-4 w-4" aria-hidden />
              )}
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openWidget())}
        aria-label={open ? "Close AI Assistant" : "Open AI Assistant"}
        aria-expanded={open}
        className="fixed right-6 bottom-[calc(1.5rem+var(--tabbar-h,0px))] z-50 flex h-14 w-14 items-center justify-center rounded-full bg-action text-action-text shadow-lg transition-transform hover:scale-105"
      >
        <Bot className="h-6 w-6" aria-hidden />
      </button>
    </>
  );
}
