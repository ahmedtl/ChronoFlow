"use client";

import * as React from "react";
import { Client } from "@stomp/stompjs";
import { getChatMessages, getWsToken } from "@/services/chat-service";
import { CHAT_PAGE_SIZE, type ChatMessage } from "@/types/chat";

const WS_URL =
  (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080").replace(
    /^http/,
    "ws"
  ) + "/ws";

/**
 * Chat state for one project: loads the latest page of history, keeps a
 * STOMP subscription to the project's topic for real-time updates, and
 * paginates older messages with an id cursor.
 */
export function useProjectChat(projectId: number, enabled: boolean) {
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [hasMore, setHasMore] = React.useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = React.useState(false);
  const [isConnected, setIsConnected] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const clientRef = React.useRef<Client | null>(null);

  React.useEffect(() => {
    if (!enabled) return;
    let active = true;

    getChatMessages(projectId).then((result) => {
      if (!active) return;
      setIsLoading(false);
      if (result.ok) {
        setMessages(result.data);
        setHasMore(result.data.length === CHAT_PAGE_SIZE);
      } else {
        setError(Object.values(result.errors)[0]);
      }
    });

    getWsToken().then((result) => {
      if (!active) return;
      if (!result.ok) {
        setError(Object.values(result.errors)[0]);
        return;
      }
      const client = new Client({
        brokerURL: WS_URL,
        connectHeaders: { Authorization: `Bearer ${result.data.token}` },
        reconnectDelay: 5000,
        onConnect: () => {
          setIsConnected(true);
          client.subscribe(`/topic/projects/${projectId}/chat`, (frame) => {
            const message = JSON.parse(frame.body) as ChatMessage;
            setMessages((prev) =>
              prev.some((m) => m.id === message.id) ? prev : [...prev, message]
            );
          });
        },
        onWebSocketClose: () => setIsConnected(false),
      });
      clientRef.current = client;
      client.activate();
    });

    return () => {
      active = false;
      clientRef.current?.deactivate();
      clientRef.current = null;
      setMessages([]);
      setIsLoading(true);
      setHasMore(false);
      setIsLoadingOlder(false);
      setIsConnected(false);
      setError(null);
    };
  }, [projectId, enabled]);

  const oldestId = messages[0]?.id;

  const loadOlder = React.useCallback(async () => {
    if (oldestId === undefined) return;
    setIsLoadingOlder(true);
    const result = await getChatMessages(projectId, oldestId);
    setIsLoadingOlder(false);
    if (!result.ok) {
      setError(Object.values(result.errors)[0]);
      return;
    }
    setHasMore(result.data.length === CHAT_PAGE_SIZE);
    setMessages((prev) => [...result.data, ...prev]);
  }, [projectId, oldestId]);

  const send = React.useCallback(
    (message: string) => {
      clientRef.current?.publish({
        destination: `/app/projects/${projectId}/chat`,
        body: JSON.stringify({ message }),
      });
    },
    [projectId]
  );

  return {
    messages,
    isLoading,
    hasMore,
    isLoadingOlder,
    isConnected,
    error,
    send,
    loadOlder,
  };
}
