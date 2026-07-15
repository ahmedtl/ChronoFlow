"use client";

import * as React from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canModifyTask } from "@/lib/permissions";
import {
  fmtDateShort,
  fmtShort,
  fmtTime,
  taskDurationMs,
} from "@/lib/time";
import { Avatar, memberAvatarUser } from "@/components/avatar";
import { ProjectBadge } from "@/components/projects/project-badge";
import { TaskForm } from "@/components/tasks/task-form";
import { useTimeZone } from "@/hooks/use-time-zone";
import { useAuthStore } from "@/store/auth-store";
import type { Project } from "@/types/project";
import type { Task, TaskRequest } from "@/types/task";

interface TaskRowProps {
  task: Task;
  projects: Project[];
  now: Date;
  showDate?: boolean;
  showUser?: boolean;
  onUpdate: (request: TaskRequest) => Promise<boolean>;
  onDelete: () => void;
}

export function TaskRow({
  task,
  projects,
  now,
  showDate = false,
  showUser = false,
  onUpdate,
  onDelete,
}: TaskRowProps) {
  const currentUser = useAuthStore((state) => state.user);
  const timeZone = useTimeZone();
  const canModify = canModifyTask(task, currentUser?.id);
  const [isEditing, setIsEditing] = React.useState(false);
  const taskProjects = projects.filter((p) => task.projectIds.includes(p.id));

  // the user who worked on the task, looked up in the project members;
  // own tasks fall back to the authenticated user
  const creator =
    projects
      .flatMap((p) => p.members)
      .find((member) => member.userId === task.userId) ??
    (currentUser?.id === task.userId
      ? { userId: currentUser.id, ...currentUser }
      : null);

  if (isEditing) {
    return (
      <TaskForm
        projects={projects}
        task={task}
        submitLabel="Save"
        onSubmit={async (request) => {
          const ok = await onUpdate(request);
          if (ok) setIsEditing(false);
          return ok;
        }}
        onCancel={() => setIsEditing(false)}
      />
    );
  }

  return (
    <div className="group flex items-center gap-3 border-b px-4 py-2.5 text-sm transition-colors hover:bg-accent/50">
      {showDate && (
        <div className="w-16 shrink-0 text-muted-foreground">
          {fmtDateShort(task.startTime, timeZone)}
        </div>
      )}
      <div className="w-24 shrink-0 tabular-nums text-muted-foreground">
        {fmtTime(task.startTime, timeZone)}
        <span className="mx-0.5 opacity-40">–</span>
        {task.endTime ? (
          fmtTime(task.endTime, timeZone)
        ) : (
          <span className="text-primary">now</span>
        )}
      </div>
      <div className="w-16 shrink-0 text-right font-medium tabular-nums">
        {fmtShort(taskDurationMs(task, now))}
      </div>
      {showUser && (
        <div className="flex w-10 shrink-0 justify-center">
          {creator && <Avatar user={memberAvatarUser(creator)} size="xs" />}
        </div>
      )}
      <div className="min-w-0 flex-1 truncate">{task.name}</div>
      <div className="flex max-w-48 flex-wrap justify-end gap-1">
        {taskProjects.map((project) => (
          <ProjectBadge key={project.id} project={project} />
        ))}
      </div>
      <div className="flex w-13 shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        {canModify && (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit ${task.name}`}
              onClick={() => setIsEditing(true)}
              className="size-6 text-muted-foreground"
            >
              <Pencil />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Delete ${task.name}`}
              onClick={onDelete}
              className="size-6 text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
