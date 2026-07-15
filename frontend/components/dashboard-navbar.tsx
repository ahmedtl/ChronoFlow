"use client";

import * as React from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { fmtDateShort, fmtTime } from "@/lib/time";
import { useNotifications } from "@/hooks/use-notifications";
import { useTimeZone } from "@/hooks/use-time-zone";

/**
 * Live clock ticking every second. The server-rendered value differs from
 * the client's, so the hydration mismatch is suppressed; the first tick
 * corrects the display.
 */
function LiveClock() {
  const timeZone = useTimeZone();
  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex items-baseline gap-3">
      <span
        suppressHydrationWarning
        className="text-xs uppercase tracking-widest text-muted-foreground"
      >
        {now.toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
          timeZone,
        })}
      </span>
      <span
        suppressHydrationWarning
        className="font-mono text-sm tabular-nums text-foreground"
      >
        {now.toLocaleTimeString(undefined, {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
          timeZone,
        })}
      </span>
    </div>
  );
}

export function DashboardNavbar() {
  const timeZone = useTimeZone();
  const { notifications, unreadCount, markAsRead } = useNotifications();

  return (
    <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b bg-background px-3">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 h-4!" />
      <LiveClock />
      <div className="ml-auto">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={
                unreadCount > 0
                  ? `Notifications (${unreadCount} unread)`
                  : "Notifications"
              }
              className="relative text-muted-foreground"
            >
              <Bell />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="text-xs uppercase tracking-widest text-muted-foreground">
              Notifications
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                No notifications yet.
              </p>
            ) : (
              notifications.map((notification) => (
                <DropdownMenuItem
                  key={notification.id}
                  onSelect={(event) => {
                    // Keep the dropdown open so the unread state updates in place.
                    event.preventDefault();
                    if (!notification.isRead) markAsRead(notification.id);
                  }}
                  className="flex-col items-start gap-0.5 py-2"
                >
                  <span className="flex items-center gap-2">
                    {!notification.isRead && (
                      <span
                        aria-hidden
                        className="size-1.5 shrink-0 rounded-full bg-primary"
                      />
                    )}
                    <span
                      className={
                        notification.isRead
                          ? "text-muted-foreground"
                          : "font-medium"
                      }
                    >
                      {notification.message}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {fmtDateShort(notification.createdAt, timeZone)},{" "}
                    {fmtTime(notification.createdAt, timeZone)}
                  </span>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
