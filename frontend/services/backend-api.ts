import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SERVER_API_URL as API_URL } from "@/services/server-api";

const TOKEN_COOKIE = "token";

export async function backendFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;

  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });

  if (response.status === 401) {
    redirect("/api/auth/session-expired");
  }

  return response;
}
