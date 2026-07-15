import { fmtDuration } from "@/lib/time";
import type { Project } from "@/types/project";
import type { Task } from "@/types/task";

function csvField(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** CSV of tasks with task name, user, start/end time, duration and projects. */
export function tasksToCsv(tasks: Task[], projects: Project[]): string {
  const projectNames = new Map(projects.map((p) => [p.id, p.name]));
  const userNames = new Map<number, string>();
  for (const project of projects) {
    for (const member of project.members) {
      userNames.set(member.userId, `${member.firstName} ${member.lastName}`);
    }
  }

  const header = ["Task", "User", "Start time", "End time", "Duration", "Projects"];
  const rows = tasks.map((task) => [
    task.name,
    userNames.get(task.userId) ?? `User ${task.userId}`,
    task.startTime,
    task.endTime ?? "",
    task.endTime
      ? fmtDuration(
          new Date(task.endTime).getTime() - new Date(task.startTime).getTime(),
        )
      : "",
    task.projectIds
      .map((id) => projectNames.get(id) ?? `Project ${id}`)
      .join("; "),
  ]);

  return [header, ...rows]
    .map((row) => row.map(csvField).join(","))
    .join("\n");
}

/** Triggers a browser download of the given CSV content. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
