"use client";

import { useRef, useState, useTransition } from "react";
import { Bot, Send, Sparkles, User } from "lucide-react";
import { askLessonAssistantAction } from "@/services/actions/aiAssistant";
import type { AiChatMessage } from "@/services/ai/learningAssistant";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { ComposerHint, useSubmitOnEnter } from "@/components/ui/ComposerHint";
import { cn } from "@/lib/cn";

interface DisplayMessage extends AiChatMessage {
  error?: boolean;
}

export function LessonAssistantChat({ programmeId, lessonId }: { programmeId: string; lessonId: string }) {
  const [started, setStarted] = useState(false);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const handleKeyDown = useSubmitOnEnter(formRef, input.trim().length > 0 && !pending);

  function scrollToBottom() {
    requestAnimationFrame(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    });
  }

  function send(question: string) {
    const trimmed = question.trim();
    if (!trimmed || pending) return;

    const history = messages.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    scrollToBottom();

    startTransition(async () => {
      const result = await askLessonAssistantAction(programmeId, lessonId, conversationId, history, trimmed);
      if (result.ok) {
        setConversationId(result.conversationId);
        setMessages((prev) => [...prev, { role: "assistant", content: result.reply }]);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", content: result.error, error: true }]);
      }
      scrollToBottom();
    });
  }

  if (!started) {
    return (
      <div className="flex justify-end">
        <Button type="button" variant="secondary" icon={Sparkles} onClick={() => setStarted(true)}>
          Ask AI About This Lesson
        </Button>
      </div>
    );
  }

  return (
    <div className="flex h-[28rem] flex-col rounded-lg border border-border bg-bg">
      <div ref={listRef} className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <Sparkles className="h-6 w-6 text-secondary" aria-hidden />
            <p className="max-w-prose text-sm text-secondary">
              Ask anything about this lesson — it won&rsquo;t share quiz answers, but it can explain
              any part of the content a different way.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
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
                <div
                  className={cn(
                    "min-w-0 max-w-[50%] rounded-lg px-3.5 py-2.5 text-sm break-words whitespace-pre-wrap",
                    m.role === "user"
                      ? "bg-action text-action-text"
                      : m.error
                        ? "border border-error/25 bg-error-surface text-error"
                        : "bg-surface text-primary",
                  )}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {pending && (
              <div className="flex gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-secondary">
                  <Bot className="h-4 w-4" aria-hidden />
                </div>
                <div className="flex items-center rounded-lg bg-surface px-3.5 py-2.5 text-sm text-secondary">
                  Thinking…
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
        <div className="flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about this lesson…"
            rows={1}
            disabled={pending}
            className="flex-1"
          />
          <Button type="submit" icon={Send} loading={pending} disabled={!input.trim()} className="shrink-0">
            Send
          </Button>
        </div>
        <ComposerHint className="mt-1" />
      </form>
    </div>
  );
}
