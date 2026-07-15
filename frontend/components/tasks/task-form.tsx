"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fromLocalInput, toLocalInput } from "@/lib/time";
import { ProjectMultiSelect } from "@/components/tasks/project-multi-select";
import { useTimeZone } from "@/hooks/use-time-zone";
import type { Project } from "@/types/project";
import type { Task, TaskRequest } from "@/types/task";

interface TaskFormProps {
  projects: Project[];
  task?: Task;
  submitLabel: string;
  onSubmit: (request: TaskRequest) => Promise<boolean>;
  onCancel: () => void;
}

let formInstance = 0;

export function TaskForm({
  projects,
  task,
  submitLabel,
  onSubmit,
  onCancel,
}: TaskFormProps) {
  const idPrefix = React.useMemo(() => `task-form-${++formInstance}`, []);
  const timeZone = useTimeZone();
  const [name, setName] = React.useState(task?.name ?? "");
  const [start, setStart] = React.useState(
    task ? toLocalInput(new Date(task.startTime), timeZone) : ""
  );
  const [end, setEnd] = React.useState(
    task?.endTime ? toLocalInput(new Date(task.endTime), timeZone) : ""
  );
  const [projectIds, setProjectIds] = React.useState<number[]>(
    task?.projectIds ?? []
  );
  const [validationError, setValidationError] = React.useState<string | null>(
    null
  );
  const [isSaving, setIsSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setValidationError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setValidationError("Task name is required.");
      return;
    }
    if (!start) {
      setValidationError("Start time is required.");
      return;
    }
    const startIso = fromLocalInput(start, timeZone) as string;
    const endIso = fromLocalInput(end, timeZone);
    if (endIso && endIso < startIso) {
      setValidationError("End time must not be before start time.");
      return;
    }

    setIsSaving(true);
    await onSubmit({
      name: trimmed,
      startTime: startIso,
      endTime: endIso,
      projectIds,
    });
    setIsSaving(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
      className="space-y-3 border-b bg-card p-4"
    >
      {validationError && (
        <p role="alert" className="text-sm text-destructive">
          {validationError}
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-name`}>Task name</Label>
        <Input
          id={`${idPrefix}-name`}
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="What did you work on?"
          disabled={isSaving}
          className="h-8 text-sm"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-start`}>Start</Label>
          <Input
            id={`${idPrefix}-start`}
            type="datetime-local"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            disabled={isSaving}
            className="h-8 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-end`}>End</Label>
          <Input
            id={`${idPrefix}-end`}
            type="datetime-local"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            disabled={isSaving}
            className="h-8 text-sm"
          />
        </div>
      </div>
      <ProjectMultiSelect
        projects={projects}
        selected={projectIds}
        onChange={setProjectIds}
        disabled={isSaving}
      />
      <div className="flex gap-1.5">
        <Button type="submit" size="sm" disabled={isSaving} className="h-7">
          {submitLabel}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onCancel}
          className="h-7"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
