"use client";

import * as React from "react";
import { Clock, Play, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import {
  fmtDateShort,
  fmtDuration,
  fmtShort,
  localDay,
  nextLocalDay,
  startOfLocalDayIso,
  taskDurationMs,
} from "@/lib/time";
import { ProjectMultiSelect } from "@/components/tasks/project-multi-select";
import { TaskForm } from "@/components/tasks/task-form";
import { TaskList } from "@/components/tasks/task-list";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useHydrated } from "@/hooks/use-hydrated";
import {
  createTask,
  deleteTask,
  getRunningTask,
  getTaskPage,
  updateTask,
} from "@/services/task-service";
import { useTimeZone } from "@/hooks/use-time-zone";
import type { Project } from "@/types/project";
import type { PagedTasks, Task, TaskRequest } from "@/types/task";

interface TimerViewProps {
  projects: Project[];
}

const EMPTY_PAGE: PagedTasks = {
  content: [],
  page: 0,
  size: 10,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
  totalTrackedTimeMs: 0,
  memberTotals: [],
};

function firstError(errors: Record<string, string>): string {
  return Object.values(errors)[0] ?? "Something went wrong. Please try again.";
}

export function TimerView({ projects }: TimerViewProps) {
  const timeZone = useTimeZone();
  const hydrated = useHydrated();
  const confirm = useConfirm();
  const [data, setData] = React.useState<PagedTasks>(EMPTY_PAGE);
  const [runningTask, setRunningTask] = React.useState<Task | null>(null);
  const [taskName, setTaskName] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<number[]>([]);
  const [addingManual, setAddingManual] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [page, setPage] = React.useState(0);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [now, setNow] = React.useState(() => new Date());

  const todayStr = localDay(now, timeZone);
  const fromIso = startOfLocalDayIso(todayStr, timeZone) ?? undefined;
  const toIso = startOfLocalDayIso(nextLocalDay(todayStr), timeZone) ?? undefined;

  function reload() {
    setReloadKey((key) => key + 1);
  }

  React.useEffect(() => {
    let active = true;
    Promise.all([
      getTaskPage({ scope: "own", from: fromIso, to: toIso, page }),
      getRunningTask(),
    ]).then(([pageResult, runningResult]) => {
      if (!active) return;
      if (pageResult.ok) {
        if (pageResult.data.content.length === 0 && page > 0) {
          setPage((current) => Math.max(0, current - 1));
        } else {
          setData(pageResult.data);
        }
      } else {
        setError(firstError(pageResult.errors));
      }
      if (runningResult.ok) {
        setRunningTask(runningResult.data);
        if (runningResult.data) {
          setTaskName(runningResult.data.name);
          setSelectedIds(runningResult.data.projectIds);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [fromIso, toIso, page, reloadKey]);

  React.useEffect(() => {
    if (!runningTask) return;
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, [runningTask]);

  async function handleStart() {
    const trimmed = taskName.trim();
    if (!trimmed || runningTask) return;
    setError(null);
    const result = await createTask({
      name: trimmed,
      startTime: new Date().toISOString(),
      endTime: null,
      projectIds: selectedIds,
    });
    if (!result.ok) {
      setError(firstError(result.errors));
      return;
    }
    setNow(new Date());
    reload();
  }

  async function handleStop() {
    if (!runningTask) return;
    setError(null);
    const result = await updateTask(runningTask.id, {
      name: runningTask.name,
      startTime: runningTask.startTime,
      endTime: new Date().toISOString(),
      projectIds: selectedIds,
    });
    if (!result.ok) {
      setError(firstError(result.errors));
      return;
    }
    setRunningTask(null);
    setTaskName("");
    setSelectedIds([]);
    reload();
  }

  async function handleCreateManual(request: TaskRequest): Promise<boolean> {
    setError(null);
    const result = await createTask(request);
    if (!result.ok) {
      setError(firstError(result.errors));
      return false;
    }
    setAddingManual(false);
    reload();
    return true;
  }

  async function handleUpdate(
    task: Task,
    request: TaskRequest,
  ): Promise<boolean> {
    setError(null);
    const result = await updateTask(task.id, request);
    if (!result.ok) {
      setError(firstError(result.errors));
      return false;
    }
    reload();
    return true;
  }

  async function handleDelete(task: Task) {
    const confirmed = await confirm({
      title: `Delete "${task.name}"?`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return;
    setError(null);
    const result = await deleteTask(task.id);
    if (!result.ok) {
      setError(firstError(result.errors));
      return;
    }
    reload();
  }

  const elapsedMs = runningTask ? taskDurationMs(runningTask, now) : 0;

  return (
    <div className="flex h-[calc(100svh-3rem)] flex-col overflow-hidden">
      <div className="shrink-0 space-y-3 border-b bg-card p-5">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex items-stretch gap-2">
          <Input
            value={taskName}
            onChange={(e) => setTaskName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !runningTask) handleStart();
            }}
            placeholder="What are you working on?"
            aria-label="What are you working on?"
            disabled={runningTask !== null}
            className="h-11 flex-1"
          />
          {runningTask ? (
            <Button
              onClick={handleStop}
              variant="destructive"
              className="h-11 shrink-0 px-5"
            >
              <Square /> Stop
            </Button>
          ) : (
            <Button
              onClick={handleStart}
              disabled={!taskName.trim()}
              className="h-11 shrink-0 px-5"
            >
              <Play /> Start
            </Button>
          )}
        </div>
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <ProjectMultiSelect
              projects={projects}
              selected={selectedIds}
              onChange={setSelectedIds}
            />
          </div>
          <div
            className={`shrink-0 select-none font-mono text-2xl tabular-nums tracking-widest ${
              runningTask ? "text-primary" : "text-muted-foreground"
            }`}
          >
            {hydrated ? fmtDuration(elapsedMs) : fmtDuration(0)}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background px-4 py-2.5">
          <div className="flex items-center gap-3">
            <span className="text-xs uppercase tracking-widest text-muted-foreground">
              Today
            </span>
            <span className="text-xs text-muted-foreground">
              {hydrated ? fmtDateShort(now.toISOString(), timeZone) : null}
            </span>
            {data.totalTrackedTimeMs > 0 && (
              <span className="text-xs font-semibold tabular-nums text-primary">
                {fmtShort(data.totalTrackedTimeMs)}
              </span>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAddingManual(!addingManual)}
            className="h-7 text-xs"
          >
            <Plus /> Add entry
          </Button>
        </div>

        {addingManual && (
          <TaskForm
            projects={projects}
            submitLabel="Add"
            onSubmit={handleCreateManual}
            onCancel={() => setAddingManual(false)}
          />
        )}

        {data.totalElements === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-muted-foreground">
            <Clock size={36} className="opacity-15" />
            <span className="text-sm">
              No entries today — start the timer or add one manually.
            </span>
          </div>
        ) : (
          <>
            <TaskList
              tasks={data.content}
              projects={projects}
              now={now}
              emptyMessage=""
              onUpdate={handleUpdate}
              onDelete={handleDelete}
            />
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
