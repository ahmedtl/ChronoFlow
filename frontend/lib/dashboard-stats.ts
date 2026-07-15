import { isInLocalMonth, isSameLocalDay, taskDurationMs } from "@/lib/time";
import type { Project } from "@/types/project";
import type { Task } from "@/types/task";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface DayTime {
  /** Noon-ish instant within the calendar day, for label formatting. */
  date: Date;
  trackedMs: number;
}

export interface ProjectTime {
  projectId: number | null;
  name: string;
  trackedMs: number;
}

export interface DashboardStats {
  totalMs: number;
  todayMs: number;
  weekMs: number;
  monthMs: number;
  totalProjects: number;
  sharedProjects: number;
  totalTasks: number;
  mostActiveProject: ProjectTime | null;
  last7Days: DayTime[];
  timeByProject: ProjectTime[];
  recentTasks: Task[];
}

export const RECENT_TASKS_LIMIT = 10;

/** "YYYY-MM" of the instant in the given time zone. */
function localMonth(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(date)
    .slice(0, 7);
}

/** Days since the start of the week (Monday) in the given time zone. */
function daysSinceMonday(date: Date, timeZone?: string): number {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
  return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(weekday);
}

/** Total time of tasks started on the given calendar day; a task counts
 * fully towards the day it started (same rule as the Timer page). */
function dayMs(tasks: Task[], day: Date, timeZone: string | undefined, now: Date): number {
  return tasks
    .filter((task) => isSameLocalDay(task.startTime, day, timeZone))
    .reduce((sum, task) => sum + taskDurationMs(task, now), 0);
}

/**
 * All dashboard metrics for the authenticated user, computed from their own
 * tasks (`scope=own`) so tracked time never includes other members' work.
 */
export function computeDashboardStats(
  tasks: Task[],
  projects: Project[],
  timeZone: string | undefined,
  now: Date,
): DashboardStats {
  const totalMs = tasks.reduce((sum, task) => sum + taskDurationMs(task, now), 0);
  const todayMs = dayMs(tasks, now, timeZone, now);

  let weekMs = 0;
  for (let i = 0; i <= daysSinceMonday(now, timeZone); i++) {
    weekMs += dayMs(tasks, new Date(now.getTime() - i * DAY_MS), timeZone, now);
  }

  const month = localMonth(now, timeZone);
  const monthMs = tasks
    .filter((task) => isInLocalMonth(task.startTime, month, timeZone))
    .reduce((sum, task) => sum + taskDurationMs(task, now), 0);

  const last7Days: DayTime[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(now.getTime() - i * DAY_MS);
    last7Days.push({ date: day, trackedMs: dayMs(tasks, day, timeZone, now) });
  }

  const byProject = new Map<number, number>();
  let noProjectMs = 0;
  for (const task of tasks) {
    const duration = taskDurationMs(task, now);
    if (task.projectIds.length === 0) {
      noProjectMs += duration;
      continue;
    }
    for (const projectId of task.projectIds) {
      byProject.set(projectId, (byProject.get(projectId) ?? 0) + duration);
    }
  }
  const timeByProject: ProjectTime[] = projects
    .map((project) => ({
      projectId: project.id as number | null,
      name: project.name,
      trackedMs: byProject.get(project.id) ?? 0,
    }))
    .filter((entry) => entry.trackedMs > 0)
    .sort((a, b) => b.trackedMs - a.trackedMs);
  const mostActiveProject = timeByProject[0] ?? null;
  if (noProjectMs > 0) {
    timeByProject.push({ projectId: null, name: "No project", trackedMs: noProjectMs });
    timeByProject.sort((a, b) => b.trackedMs - a.trackedMs);
  }

  const recentTasks = [...tasks]
    .sort(
      (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime(),
    )
    .slice(0, RECENT_TASKS_LIMIT);

  return {
    totalMs,
    todayMs,
    weekMs,
    monthMs,
    totalProjects: projects.length,
    sharedProjects: projects.filter((p) => p.members.length > 1).length,
    totalTasks: tasks.length,
    mostActiveProject,
    last7Days,
    timeByProject,
    recentTasks,
  };
}
