"use client";

import * as React from "react";
import { Download } from "lucide-react";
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
import { downloadCsv, tasksToCsv } from "@/lib/csv";
import { fmtShort, isInLocalMonth, taskDurationMs, toLocalInput } from "@/lib/time";
import { useTimeZone } from "@/hooks/use-time-zone";
import type { Project } from "@/types/project";
import type { Task } from "@/types/task";

interface ExportModalProps {
  project: Project;
  projects: Project[];
  /** Tasks of the project and all its subprojects. */
  tasks: Task[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function currentMonth(timeZone: string): string {
  return toLocalInput(new Date(), timeZone).slice(0, 7);
}

export function ExportModal({
  project,
  projects,
  tasks,
  open,
  onOpenChange,
}: ExportModalProps) {
  const timeZone = useTimeZone();
  const [scope, setScope] = React.useState<"month" | "all">("month");
  const [month, setMonth] = React.useState(() => currentMonth(timeZone));

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setScope("month");
      setMonth(currentMonth(timeZone));
    }
    onOpenChange(nextOpen);
  }

  const now = new Date();
  const exportTasks =
    scope === "month"
      ? tasks.filter((task) => isInLocalMonth(task.startTime, month, timeZone))
      : tasks;
  const totalMs = exportTasks.reduce(
    (sum, task) => sum + taskDurationMs(task, now),
    0,
  );
  const subprojectCount = projects.filter(
    (p) => p.parentProjectId === project.id,
  ).length;

  function handleExport() {
    const suffix = scope === "month" ? month : "all";
    downloadCsv(
      `${project.name.replace(/\s+/g, "_")}_${suffix}.csv`,
      tasksToCsv(exportTasks, projects),
    );
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Export tasks</DialogTitle>
          <DialogDescription>
            Download the tasks of {project.name}
            {subprojectCount > 0 &&
              ` and its ${subprojectCount} ${
                subprojectCount === 1 ? "subproject" : "subprojects"
              }`}{" "}
            as a CSV file.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={scope === "month" ? "default" : "outline"}
              aria-pressed={scope === "month"}
              onClick={() => setScope("month")}
              className="flex-1"
            >
              Month
            </Button>
            <Button
              type="button"
              size="sm"
              variant={scope === "all" ? "default" : "outline"}
              aria-pressed={scope === "all"}
              onClick={() => setScope("all")}
              className="flex-1"
            >
              All time
            </Button>
          </div>
          {scope === "month" && (
            <Input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="Month"
            />
          )}
          <div className="space-y-1 rounded-md border bg-muted/50 px-3 py-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Tasks</span>
              <span className="font-medium tabular-nums">
                {exportTasks.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Total time</span>
              <span className="font-medium tabular-nums">
                {fmtShort(totalMs)}
              </span>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleExport}
            disabled={exportTasks.length === 0}
          >
            <Download /> Export CSV
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
