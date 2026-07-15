"use client";

import * as React from "react";
import { Client } from "@stomp/stompjs";
import { getWsToken } from "@/services/chat-service";
import {
  getNotifications,
  markNotificationRead,
} from "@/services/notification-service";
import { NOTIFICATION_LIMIT, type Notification } from "@/types/notification";
import type { UserEvent } from "@/types/user-event";
import { useAuthStore } from "@/store/auth-store";

const WS_URL =
  (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080").replace(
    /^http/,
    "ws"
  ) + "/ws";

/**
 * The authenticated user's latest notifications: loads the newest 10 on
 * mount and keeps a STOMP subscription to the user's personal topic so new
 * notifications are prepended in real time. When a project is deleted its
 * notifications are purged on the backend, so the list is re-fetched.
 */
export function useNotifications() {
  const userId = useAuthStore((state) => state.user?.id);
  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const clientRef = React.useRef<Client | null>(null);

  React.useEffect(() => {
    if (userId === undefined) return;
    let active = true;

    getNotifications().then((result) => {
      if (active && result.ok) setNotifications(result.data);
    });

    getWsToken().then((result) => {
      if (!active || !result.ok) return;
      const client = new Client({
        brokerURL: WS_URL,
        connectHeaders: { Authorization: `Bearer ${result.data.token}` },
        reconnectDelay: 5000,
        onConnect: () => {
          client.subscribe(
            `/topic/users/${userId}/notifications`,
            (frame) => {
              const notification = JSON.parse(frame.body) as Notification;
              setNotifications((prev) =>
                prev.some((n) => n.id === notification.id)
                  ? prev
                  : [notification, ...prev].slice(0, NOTIFICATION_LIMIT)
              );
            }
          );
          client.subscribe(`/topic/users/${userId}/events`, (frame) => {
            const event = JSON.parse(frame.body) as UserEvent;
            if (event.type !== "PROJECT_DELETED") return;
            getNotifications().then((result) => {
              if (active && result.ok) setNotifications(result.data);
            });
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
      setNotifications([]);
    };
  }, [userId]);

  const markAsRead = React.useCallback((id: number) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    markNotificationRead(id);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return { notifications, unreadCount, markAsRead };
}
