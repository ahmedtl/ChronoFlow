import type { ApiResult } from "@/services/auth-service";
import type { ApiErrorResponse } from "@/types/auth";
import type { Notification } from "@/types/notification";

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

/** The authenticated user's latest 10 notifications, newest first. */
export function getNotifications(): Promise<ApiResult<Notification[]>> {
  return requestJson<Notification[]>("GET", "/api/notifications");
}

/** Marks a notification as read and returns the updated notification. */
export function markNotificationRead(
  id: number
): Promise<ApiResult<Notification>> {
  return requestJson<Notification>("PUT", `/api/notifications/${id}/read`);
}
