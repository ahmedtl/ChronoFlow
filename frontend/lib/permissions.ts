import type { Project, ProjectRole } from "@/types/project";
import type { Task } from "@/types/task";

/** Role of the user in the project, or null if they are not a member. */
export function projectRole(
  project: Project,
  userId: number | undefined,
): ProjectRole | null {
  return (
    project.members.find((member) => member.userId === userId)?.role ?? null
  );
}

/** Only the OWNER may update, delete, or share a project. */
export function isProjectOwner(
  project: Project,
  userId: number | undefined,
): boolean {
  return projectRole(project, userId) === "OWNER";
}

/** Users may only modify or delete tasks they created themselves. */
export function canModifyTask(task: Task, userId: number | undefined): boolean {
  return userId !== undefined && task.userId === userId;
}
