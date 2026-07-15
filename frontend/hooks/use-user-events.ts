"use client";

import * as React from "react";
import { Client } from "@stomp/stompjs";
import { getWsToken } from "@/services/chat-service";
import { useAuthStore } from "@/store/auth-store";
import type { UserEvent } from "@/types/user-event";

const WS_URL =
  (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080").replace(
    /^http/,
    "ws"
  ) + "/ws";

/**
 * Subscribes to the authenticated user's events topic and invokes the
 * callback for every event, so callers can refresh their data instantly
 * when another user shares/deletes a project or changes tasks.
 */
export function useUserEvents(onEvent: (event: UserEvent) => void) {
  const userId = useAuthStore((state) => state.user?.id);
  const clientRef = React.useRef<Client | null>(null);
  const onEventRef = React.useRef(onEvent);

  // Keep the latest callback without resubscribing on every render.
  React.useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  React.useEffect(() => {
    if (userId === undefined) return;
    let active = true;

    getWsToken().then((result) => {
      if (!active || !result.ok) return;
      const client = new Client({
        brokerURL: WS_URL,
        connectHeaders: { Authorization: `Bearer ${result.data.token}` },
        reconnectDelay: 5000,
        onConnect: () => {
          client.subscribe(`/topic/users/${userId}/events`, (frame) => {
            onEventRef.current(JSON.parse(frame.body) as UserEvent);
          });
        },
      });
      clientRef.current = client;
      client.activate();
    });

    return () => {
      active = false;
      clientRef.current?.deactivate();
      clientRef.current = null;
    };
  }, [userId]);
}
