import type { ApiResult } from "@/services/auth-service";
import type { ApiErrorResponse } from "@/types/auth";
import type { ChatMessage } from "@/types/chat";

async function requestJson<T>(
  method: string,
  url: string
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, { method });
  } catch {
    return {
      ok: false,
      errors: { form: "Unable to reach the server. Please try again." },
    };
  }

  if (response.ok) {
    return { ok: true, data: (await response.json()) as T };
  }

  const errorBody = (await response.json().catch(() => null)) as ApiErrorResponse | null;
  return {
    ok: false,
    errors: errorBody?.errors ?? { form: "Something went wrong. Please try again." },
  };
}

/** The latest page of messages, or the page older than `before` (message id). */
export function getChatMessages(
  projectId: number,
  before?: number
): Promise<ApiResult<ChatMessage[]>> {
  const query = before !== undefined ? `?before=${before}` : "";
  return requestJson<ChatMessage[]>(
    "GET",
    `/api/projects/${projectId}/chat/messages${query}`
  );
}

/** The JWT used to authenticate the STOMP connection to the backend. */
export function getWsToken(): Promise<ApiResult<{ token: string }>> {
  return requestJson<{ token: string }>("GET", "/api/auth/ws-token");
}
