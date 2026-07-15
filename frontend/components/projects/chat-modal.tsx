"use client";

import * as React from "react";
import { MessageSquare, Send } from "lucide-react";
import { Avatar, memberAvatarUser } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useProjectChat } from "@/hooks/use-project-chat";
import { useTimeZone } from "@/hooks/use-time-zone";
import { projectColor } from "@/lib/project-colors";
import { fmtTime } from "@/lib/time";
import { useAuthStore } from "@/store/auth-store";
import type { ChatMessage } from "@/types/chat";
import type { Project } from "@/types/project";

interface ChatModalProps {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SAME_SENDER_WINDOW_MS = 5 * 60 * 1000;

function dayLabel(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone,
  });
}

function groupByDay(
  messages: ChatMessage[],
  timeZone: string
): { label: string; messages: ChatMessage[] }[] {
  const groups: { label: string; messages: ChatMessage[] }[] = [];
  for (const message of messages) {
    const label = dayLabel(message.createdAt, timeZone);
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.messages.push(message);
    } else {
      groups.push({ label, messages: [message] });
    }
  }
  return groups;
}

export function ChatModal({ project, open, onOpenChange }: ChatModalProps) {
  const currentUser = useAuthStore((state) => state.user);
  const timeZone = useTimeZone();
  const {
    messages,
    isLoading,
    hasMore,
    isLoadingOlder,
    isConnected,
    error,
    send,
    loadOlder,
  } = useProjectChat(project.id, open);

  const [draft, setDraft] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  // the dialog content mounts in a portal after the first render, so the
  // anchoring effect must re-run once the container element exists
  const [isContainerMounted, setIsContainerMounted] = React.useState(false);
  const attachContainer = React.useCallback((el: HTMLDivElement | null) => {
    containerRef.current = el;
    setIsContainerMounted(el !== null);
  }, []);
  const prevScrollHeightRef = React.useRef<number | null>(null);
  const firstMessageIdRef = React.useRef<number | null>(null);
  const lastMessageIdRef = React.useRef<number | null>(null);

  // Keep the view anchored: stay in place when older messages are
  // prepended, follow the bottom when a new message arrives.
  React.useLayoutEffect(() => {
    const el = containerRef.current;
    if (!isContainerMounted || !el) return;
    const firstId = messages[0]?.id ?? null;
    const lastId = messages[messages.length - 1]?.id ?? null;
    const prepended =
      firstId !== firstMessageIdRef.current &&
      lastId === lastMessageIdRef.current;
    if (prepended && prevScrollHeightRef.current !== null) {
      el.scrollTop = el.scrollHeight - prevScrollHeightRef.current;
      prevScrollHeightRef.current = null;
    } else if (lastId !== lastMessageIdRef.current) {
      el.scrollTop = el.scrollHeight;
    }
    firstMessageIdRef.current = firstId;
    lastMessageIdRef.current = lastId;

    // While the history is too short to overflow the container there is no
    // scrollbar, so the scroll-to-top trigger can never fire — keep loading
    // older pages until the container overflows or the history is exhausted.
    if (hasMore && !isLoadingOlder && el.scrollHeight <= el.clientHeight) {
      prevScrollHeightRef.current = el.scrollHeight;
      void loadOlder();
    }
  }, [isContainerMounted, messages, hasMore, isLoadingOlder, loadOlder]);

  function handleScroll() {
    const el = containerRef.current;
    if (!el || el.scrollTop > 0 || !hasMore || isLoadingOlder) return;
    prevScrollHeightRef.current = el.scrollHeight;
    void loadOlder();
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !isConnected) return;
    send(trimmed);
    setDraft("");
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setDraft("");
    onOpenChange(nextOpen);
  }

  const groups = groupByDay(messages, timeZone);
  const color = projectColor(project.id);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-full"
              style={{ background: color }}
            />
            <span className="truncate">{project.name}</span>
            <MessageSquare
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          </DialogTitle>
          <div className="flex flex-wrap gap-1.5">
            {project.members.map((member) => (
              <Avatar
                key={member.userId}
                user={memberAvatarUser(member)}
                size="xs"
              />
            ))}
          </div>
        </DialogHeader>

        <div
          ref={attachContainer}
          onScroll={handleScroll}
          role="log"
          aria-label="Messages"
          className="h-[min(28rem,60vh)] overflow-y-auto border-y py-3 text-sm"
        >
          {isLoadingOlder && (
            <p className="py-1 text-center text-xs text-muted-foreground">
              Loading older messages…
            </p>
          )}
          {!isLoading && messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
              <MessageSquare aria-hidden="true" className="size-8 opacity-20" />
              <span>No messages yet. Start the conversation.</span>
            </div>
          )}

          {groups.map((group) => (
            <div key={group.label}>
              <div className="my-3 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="shrink-0 text-xs uppercase tracking-widest text-muted-foreground">
                  {group.label}
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>

              {group.messages.map((message, index) => {
                const author = memberAvatarUser({
                  userId: message.senderId,
                  firstName: message.senderFirstName,
                  lastName: message.senderLastName,
                });
                const isMe = message.senderId === currentUser?.id;
                const previous = group.messages[index - 1];
                const gapMs = previous
                  ? new Date(message.createdAt).getTime() -
                    new Date(previous.createdAt).getTime()
                  : Infinity;
                const showHeader =
                  previous?.senderId !== message.senderId ||
                  gapMs > SAME_SENDER_WINDOW_MS;

                return (
                  <div
                    key={message.id}
                    className={`flex gap-2.5 ${showHeader ? "mt-2.5" : "mt-0.5"}`}
                  >
                    <div className="w-5 shrink-0 pt-0.5">
                      {showHeader && <Avatar user={author} size="xs" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      {showHeader && (
                        <div className="flex items-baseline gap-2">
                          <span
                            className="text-xs font-semibold"
                            style={{ color: author.color }}
                          >
                            {isMe ? "You" : author.name}
                          </span>
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {fmtTime(message.createdAt, timeZone)}
                          </span>
                        </div>
                      )}
                      <p className="wrap-break-word leading-relaxed">
                        {message.message}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="flex gap-2">
          <Input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message…"
            aria-label="Message"
          />
          <Button
            type="submit"
            size="icon"
            variant="outline"
            aria-label="Send"
            disabled={!draft.trim() || !isConnected}
          >
            <Send />
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
