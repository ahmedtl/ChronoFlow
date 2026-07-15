export type ProjectRole = "OWNER" | "MEMBER";

export interface ProjectMember {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  role: ProjectRole;
}

export interface Project {
  id: number;
  name: string;
  parentProjectId: number | null;
  members: ProjectMember[];
}

export interface ProjectRequest {
  name: string;
  parentProjectId: number | null;
}

export interface ProjectStats {
  totalTrackedTimeMs: number;
  taskCount: number;
}
