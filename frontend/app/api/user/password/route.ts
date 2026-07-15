import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SERVER_API_URL as API_URL } from "@/services/server-api";
import type { ApiErrorResponse, ChangePasswordRequest } from "@/types/auth";

const TOKEN_COOKIE = "token";

export async function PUT(request: Request) {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json<ApiErrorResponse>(
      { errors: { form: "Your session has expired. Please sign in again." } },
      { status: 401 }
    );
  }

  const body = (await request.json()) as ChangePasswordRequest;

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${API_URL}/api/users/me/password`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
  } catch {
    return NextResponse.json<ApiErrorResponse>(
      { errors: { form: "Unable to reach the server. Please try again." } },
      { status: 502 }
    );
  }

  if (backendResponse.ok) {
    return new NextResponse(null, { status: 204 });
  }

  const data = await backendResponse.json().catch(() => null);
  return NextResponse.json(
    data ?? { errors: { form: "Something went wrong. Please try again." } },
    { status: backendResponse.status }
  );
}
