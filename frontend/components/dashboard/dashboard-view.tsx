"use client";

import * as React from "react";
import { computeDashboardStats } from "@/lib/dashboard-stats";
import { projectColor } from "@/lib/project-colors";
import { fmtShort } from "@/lib/time";
import { ActivityHeatmap } from "@/components/dashboard/activity-heatmap";
import { ProjectTimeChart } from "@/components/dashboard/project-time-chart";
import { TrackedTimeChart } from "@/components/dashboard/tracked-time-chart";
import { getDailyActivity } from "@/services/dashboard-service";
import { getProjects } from "@/services/project-service";
import { getTasks } from "@/services/task-service";
import { useTimeZone } from "@/hooks/use-time-zone";
import { useUserEvents } from "@/hooks/use-user-events";
import type { DailyActivity } from "@/types/activity";
import type { Project } from "@/types/project";
import type { Task } from "@/types/task";

interface DashboardViewProps {
  initialTasks: Task[];
  initialProjects: Project[];
  /** The server's clock at render time, seeding `now` so running tasks'
   * live durations match between the server HTML and the first client render
   * (avoids a hydration mismatch). Falls back to the browser clock when the
   * component is rendered client-only (e.g. in tests). */
  serverNow?: number;
}

function StatCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">
        {label}
      </p>
      <div className="mt-1.5 text-2xl font-semibold">{children}</div>
    </div>
  );
}

function ChartCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="mb-4 text-xs uppercase tracking-widest text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function DashboardView({
  initialTasks,
  initialProjects,
  serverNow,
}: DashboardViewProps) {
  const timeZone = useTimeZone();
  const [tasks, setTasks] = React.useState(initialTasks);
  const [projects, setProjects] = React.useState(initialProjects);
  const [activity, setActivity] = React.useState<DailyActivity[]>([]);
  const [now, setNow] = React.useState(() => new Date(serverNow ?? Date.now()));

  // The heatmap's daily aggregates are grouped by the backend in the
  // user's time zone, which only the browser can resolve reliably.
  React.useEffect(() => {
    let active = true;
    getDailyActivity(timeZone).then((result) => {
      if (active && result.ok) setActivity(result.data);
    });
    return () => {
      active = false;
    };
  }, [timeZone]);

  // Another user shared/deleted a project or changed tasks: re-fetch so the
  // dashboard updates instantly. Failures are ignored silently.
  useUserEvents(() => {
    getTasks("own").then((result) => {
      if (result.ok) setTasks(result.data);
    });
    getProjects().then((result) => {
      if (result.ok) setProjects(result.data);
    });
    getDailyActivity(timeZone).then((result) => {
      if (result.ok) setActivity(result.data);
    });
    setNow(new Date());
  });

  const stats = computeDashboardStats(tasks, projects, timeZone, now);

  return (
    <div className="space-y-4 p-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Today">{fmtShort(stats.todayMs)}</StatCard>
        <StatCard label="This week">{fmtShort(stats.weekMs)}</StatCard>
        <StatCard label="This month">{fmtShort(stats.monthMs)}</StatCard>
        <StatCard label="Total tracked">{fmtShort(stats.totalMs)}</StatCard>
        <StatCard label="Projects">{stats.totalProjects}</StatCard>
        <StatCard label="Shared projects">{stats.sharedProjects}</StatCard>
        <StatCard label="Tracked tasks">{stats.totalTasks}</StatCard>
        <StatCard label="Most active project">
          {stats.mostActiveProject ? (
            <span className="flex items-center gap-2 truncate text-lg">
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full"
                style={{
                  background: projectColor(
                    stats.mostActiveProject.projectId ?? 0,
                  ),
                }}
              />
              <span className="truncate">{stats.mostActiveProject.name}</span>
              <span className="ml-auto shrink-0 text-sm font-normal text-muted-foreground">
                {fmtShort(stats.mostActiveProject.trackedMs)}
              </span>
            </span>
          ) : (
            <span className="text-sm font-normal text-muted-foreground">
              No tracked time yet
            </span>
          )}
        </StatCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard title="Tracked time — last 7 days">
          <TrackedTimeChart days={stats.last7Days} timeZone={timeZone} />
        </ChartCard>
        <ChartCard title="Time by project">
          <ProjectTimeChart entries={stats.timeByProject} />
        </ChartCard>
      </div>

      <ChartCard title="Activity">
        <ActivityHeatmap activity={activity} timeZone={timeZone} now={now} />
      </ChartCard>
    </div>
  );
}
