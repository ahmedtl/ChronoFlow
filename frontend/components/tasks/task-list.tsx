"use client";

import { TaskRow } from "@/components/tasks/task-row";
import type { Project } from "@/types/project";
import type { Task, TaskRequest } from "@/types/task";

interface TaskListProps {
  tasks: Task[];
  projects: Project[];
  now: Date;
  showDate?: boolean;
  showUser?: boolean;
  emptyMessage: string;
  onUpdate: (task: Task, request: TaskRequest) => Promise<boolean>;
  onDelete: (task: Task) => void;
}

export function TaskList({
  tasks,
  projects,
  now,
  showDate = false,
  showUser = false,
  emptyMessage,
  onUpdate,
  onDelete,
}: TaskListProps) {
  return (
    <div>
      <div className="flex items-center gap-3 border-b px-4 py-2 text-xs uppercase tracking-widest text-muted-foreground select-none">
        {showDate && <div className="w-16 shrink-0">Date</div>}
        <div className="w-24 shrink-0">Time</div>
        <div className="w-16 shrink-0 text-right">Duration</div>
        {showUser && <div className="w-10 shrink-0">User</div>}
        <div className="flex-1">Task</div>
        <div>Projects</div>
        <div className="w-13 shrink-0" />
      </div>
      {tasks.length === 0 ? (
        <p className="px-4 py-16 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </p>
      ) : (
        tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            projects={projects}
            now={now}
            showDate={showDate}
            showUser={showUser}
            onUpdate={(request) => onUpdate(task, request)}
            onDelete={() => onDelete(task)}
          />
        ))
      )}
    </div>
  );
}
