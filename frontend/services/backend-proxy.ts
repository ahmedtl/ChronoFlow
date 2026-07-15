import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SERVER_API_URL as API_URL } from "@/services/server-api";
import type { ApiErrorResponse } from "@/types/auth";

const TOKEN_COOKIE = "token";

/**
 * Forwards a request from a Next.js route handler to the Spring Boot
 * backend, attaching the JWT from the httpOnly cookie.
 */
export async function proxyToBackend(
  path: string,
  options: { method: string; body?: unknown }
): Promise<NextResponse> {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json<ApiErrorResponse>(
      { errors: { form: "Your session has expired. Please sign in again." } },
      { status: 401 }
    );
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  let body: string | undefined;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${API_URL}${path}`, {
      method: options.method,
      headers,
      body,
    });
  } catch {
    return NextResponse.json<ApiErrorResponse>(
      { errors: { form: "Unable to reach the server. Please try again." } },
      { status: 502 }
    );
  }

  if (backendResponse.status === 204) {
    return new NextResponse(null, { status: 204 });
  }

  const data = await backendResponse.json().catch(() => null);
  return NextResponse.json(
    data ?? { errors: { form: "Something went wrong. Please try again." } },
    { status: backendResponse.status }
  );
}
