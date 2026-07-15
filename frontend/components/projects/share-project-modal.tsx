"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Avatar, memberAvatarUser } from "@/components/avatar";
import { validateEmail } from "@/lib/validation";
import { shareProject } from "@/services/project-service";
import type { Project } from "@/types/project";

interface ShareProjectModalProps {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onShared: () => void;
}

export function ShareProjectModal({
  project,
  open,
  onOpenChange,
  onShared,
}: ShareProjectModalProps) {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isSharing, setIsSharing] = React.useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setEmail("");
      setError(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    const validationError = validateEmail(trimmed);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setIsSharing(true);
    const result = await shareProject(project.id, trimmed);
    setIsSharing(false);
    if (!result.ok) {
      setError(
        Object.values(result.errors)[0] ??
          "Something went wrong. Please try again.",
      );
      return;
    }
    setEmail("");
    onShared();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share {project.name}</DialogTitle>
          <DialogDescription>
            Invite someone by email. They can view the project and track their
            own tasks in it.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <Input
            autoFocus
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@example.com"
            aria-label="Email"
            disabled={isSharing}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSharing || !email.trim()}>
              Share
            </Button>
          </DialogFooter>
        </form>
        <div className="space-y-2 border-t pt-3">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Members
          </p>
          <ul className="space-y-1.5">
            {project.members.map((member) => (
              <li key={member.userId} className="flex items-center gap-2">
                <Avatar user={memberAvatarUser(member)} size="sm" />
                <span className="min-w-0 flex-1 truncate">
                  {member.firstName} {member.lastName}
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    {member.email}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {member.role === "OWNER" ? "Owner" : "Member"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
