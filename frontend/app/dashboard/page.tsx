import { DashboardView } from "@/components/dashboard/dashboard-view";
import { backendFetch } from "@/services/backend-api";
import { nowMs } from "@/lib/time";
import type { Project } from "@/types/project";
import type { Task } from "@/types/task";

export default async function DashboardPage() {
  const serverNow = nowMs();
  const [tasksResponse, projectsResponse] = await Promise.all([
    backendFetch("/api/tasks?scope=own"),
    backendFetch("/api/projects"),
  ]);
  const tasks: Task[] = tasksResponse.ok
    ? ((await tasksResponse.json()) as Task[])
    : [];
  const projects: Project[] = projectsResponse.ok
    ? ((await projectsResponse.json()) as Project[])
    : [];

  return (
    <DashboardView
      initialTasks={tasks}
      initialProjects={projects}
      serverNow={serverNow}
    />
  );
}
