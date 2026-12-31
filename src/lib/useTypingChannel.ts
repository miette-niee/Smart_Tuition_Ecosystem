"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isPersistedConversationId } from "@/lib/conversationId";

const PING_EVERY_MS = 3000;

export function useTypingChannel(conversationId: string | null): {
  typists: string[];
  notifyTyping: () => void;
} {
  const [feed, setFeed] = useState<{ conversationId: string; names: string[] } | null>(null);
  const lastPingRef = useRef(0);

  useEffect(() => {
    if (!conversationId || !isPersistedConversationId(conversationId)) return;

    const source = new EventSource(
      `/api/conversations/${encodeURIComponent(conversationId)}/typing/stream`,
    );
    source.onmessage = (event) => {
      try {
        const names: unknown = JSON.parse(event.data);
        if (Array.isArray(names)) {
          setFeed({
            conversationId,
            names: names.filter((name): name is string => typeof name === "string"),
          });
        }
      } catch {
        return;
      }
    };
    source.onerror = () => setFeed({ conversationId, names: [] });

    return () => source.close();
  }, [conversationId]);

  const notifyTyping = useCallback(() => {
    if (!conversationId || !isPersistedConversationId(conversationId)) return;
    const now = Date.now();
    if (now - lastPingRef.current < PING_EVERY_MS) return;
    lastPingRef.current = now;
    void fetch(`/api/conversations/${encodeURIComponent(conversationId)}/typing`, {
      method: "POST",
      keepalive: true,
    }).catch(() => {});
  }, [conversationId]);

  const typists =
    feed && conversationId && feed.conversationId === conversationId ? feed.names : [];

  return { typists, notifyTyping };
}

export function typingLabel(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} is typing`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are typing`;
  return `${names[0]} and ${names.length - 1} others are typing`;
}
