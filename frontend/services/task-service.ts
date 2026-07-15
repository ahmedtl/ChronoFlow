import type { ApiResult } from "@/services/auth-service";
import type { ApiErrorResponse } from "@/types/auth";
import type { PagedTasks, Task, TaskRequest } from "@/types/task";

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

export function getTasks(scope?: "own"): Promise<ApiResult<Task[]>> {
  return requestJson<Task[]>(
    "GET",
    scope === "own" ? "/api/tasks?scope=own" : "/api/tasks"
  );
}

export interface TaskPageParams {
  scope?: "own";
  projectId?: number;
  /** ISO instant, inclusive lower bound on start time. */
  from?: string;
  /** ISO instant, exclusive upper bound on start time. */
  to?: string;
  userId?: number;
  page: number;
  size?: number;
}

export function getTaskPage(
  params: TaskPageParams
): Promise<ApiResult<PagedTasks>> {
  const query = new URLSearchParams();
  if (params.scope) query.set("scope", params.scope);
  if (params.projectId !== undefined)
    query.set("projectId", String(params.projectId));
  if (params.from) query.set("from", params.from);
  if (params.to) query.set("to", params.to);
  if (params.userId !== undefined) query.set("userId", String(params.userId));
  query.set("page", String(params.page));
  query.set("size", String(params.size ?? 6));
  return requestJson<PagedTasks>("GET", `/api/tasks/page?${query.toString()}`);
}

export function getRunningTask(): Promise<ApiResult<Task | null>> {
  return requestJson<Task | null>("GET", "/api/tasks/running");
}

export function createTask(request: TaskRequest): Promise<ApiResult<Task>> {
  return requestJson<Task>("POST", "/api/tasks", request);
}

export function updateTask(
  id: number,
  request: TaskRequest
): Promise<ApiResult<Task>> {
  return requestJson<Task>("PUT", `/api/tasks/${id}`, request);
}

export function deleteTask(id: number): Promise<ApiResult<null>> {
  return requestJson<null>("DELETE", `/api/tasks/${id}`);
}
