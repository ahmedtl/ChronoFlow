import type { ApiResult } from "@/services/auth-service";
import type { ApiErrorResponse } from "@/types/auth";
import type { Project, ProjectRequest, ProjectStats } from "@/types/project";

async function requestJson<T>(
  method: string,
  url: string,
  body?: unknown
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  } catch {
    return {
      ok: false,
      errors: { form: "Unable to reach the server. Please try again." },
    };
  }

  if (response.ok) {
    const data =
      response.status === 204 ? (null as T) : ((await response.json()) as T);
    return { ok: true, data };
  }

  const errorBody = (await response.json().catch(() => null)) as ApiErrorResponse | null;
  return {
    ok: false,
    errors: errorBody?.errors ?? { form: "Something went wrong. Please try again." },
  };
}

export function getProjects(): Promise<ApiResult<Project[]>> {
  return requestJson<Project[]>("GET", "/api/projects");
}

export function createProject(request: ProjectRequest): Promise<ApiResult<Project>> {
  return requestJson<Project>("POST", "/api/projects", request);
}

export function updateProject(
  id: number,
  request: ProjectRequest
): Promise<ApiResult<Project>> {
  return requestJson<Project>("PUT", `/api/projects/${id}`, request);
}

export function deleteProject(id: number): Promise<ApiResult<null>> {
  return requestJson<null>("DELETE", `/api/projects/${id}`);
}

export function getProjectStats(id: number): Promise<ApiResult<ProjectStats>> {
  return requestJson<ProjectStats>("GET", `/api/projects/${id}/stats`);
}

export function shareProject(
  id: number,
  email: string
): Promise<ApiResult<Project>> {
  return requestJson<Project>("POST", `/api/projects/${id}/share`, { email });
}
