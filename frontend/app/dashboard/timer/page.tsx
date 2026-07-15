import { TimerView } from "@/components/tasks/timer-view";
import { backendFetch } from "@/services/backend-api";
import type { Project } from "@/types/project";

export default async function TimerPage() {
  const projectsResponse = await backendFetch("/api/projects");
  const projects: Project[] = projectsResponse.ok
    ? ((await projectsResponse.json()) as Project[])
    : [];

  return <TimerView projects={projects} />;
}
