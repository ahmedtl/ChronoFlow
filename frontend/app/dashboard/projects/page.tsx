import { ProjectsView } from "@/components/projects/projects-view";
import { backendFetch } from "@/services/backend-api";
import type { Project } from "@/types/project";

export default async function ProjectsPage() {
  const projectsResponse = await backendFetch("/api/projects");
  const projects: Project[] = projectsResponse.ok
    ? ((await projectsResponse.json()) as Project[])
    : [];

  return <ProjectsView initialProjects={projects} />;
}
