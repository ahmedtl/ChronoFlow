"use client";

import { Avatar, memberAvatarUser } from "@/components/avatar";
import { fmtShort } from "@/lib/time";
import type { ProjectMember } from "@/types/project";
import type { MemberTime } from "@/types/task";

interface MemberTimeBreakdownProps {
  members: ProjectMember[];
  /** Per-member totals over the filtered set, computed by the backend. */
  memberTotals: MemberTime[];
  selectedUserId: number | null;
  onUserChange: (userId: number | null) => void;
}

export function MemberTimeBreakdown({
  members,
  memberTotals,
  selectedUserId,
  onUserChange,
}: MemberTimeBreakdownProps) {
  const totalsByUserId = new Map(
    memberTotals.map((entry) => [entry.userId, entry.totalTrackedTimeMs]),
  );
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => onUserChange(null)}
        aria-pressed={selectedUserId === null}
        className={`h-6 rounded-full border px-2.5 text-xs font-medium transition-colors ${
          selectedUserId === null
            ? "border-transparent bg-primary text-primary-foreground"
            : "border-input text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        }`}
      >
        All
      </button>
      <ul className="flex flex-wrap items-center gap-3">
        {members.map((member) => {
          const totalMs = totalsByUserId.get(member.userId) ?? 0;
          const isSelected = selectedUserId === member.userId;
          return (
            <li key={member.userId}>
              <button
                type="button"
                onClick={() =>
                  onUserChange(isSelected ? null : member.userId)
                }
                aria-pressed={isSelected}
                aria-label={`Filter by ${member.firstName} ${member.lastName}`}
                title={`Filter by ${member.firstName} ${member.lastName}`}
                className={`flex cursor-pointer items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2 transition hover:bg-accent ${
                  selectedUserId !== null && !isSelected ? "opacity-40" : ""
                } ${isSelected ? "ring-2 ring-ring ring-offset-1 ring-offset-background" : ""}`}
              >
                <Avatar user={memberAvatarUser(member)} size="sm" />
                <span className="text-sm tabular-nums text-muted-foreground">
                  {fmtShort(totalMs)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
