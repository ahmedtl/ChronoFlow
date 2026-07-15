import type { ApiResult } from "@/services/auth-service";
import type { ApiErrorResponse } from "@/types/auth";
import type { DailyActivity } from "@/types/activity";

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

/** The user's daily tracked activity over the last 12 months, aggregated
 * by the backend in the given time zone. */
export function getDailyActivity(
  timeZone: string
): Promise<ApiResult<DailyActivity[]>> {
  return requestJson<DailyActivity[]>(
    "GET",
    `/api/dashboard/activity?timeZone=${encodeURIComponent(timeZone)}`
  );
}
