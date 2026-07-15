import { NextResponse } from "next/server";
import { SERVER_API_URL as API_URL } from "@/services/server-api";
import type { ApiErrorResponse, LoginRequest } from "@/types/auth";

const TOKEN_COOKIE = "token";

export async function POST(request: Request) {
  const body = (await request.json()) as LoginRequest;

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return NextResponse.json<ApiErrorResponse>(
      { errors: { form: "Unable to reach the server. Please try again." } },
      { status: 502 }
    );
  }

  const data = await backendResponse.json().catch(() => null);

  if (!backendResponse.ok) {
    return NextResponse.json(
      data ?? { errors: { form: "Something went wrong. Please try again." } },
      { status: backendResponse.status }
    );
  }

  const response = NextResponse.json({ user: data.user });
  response.cookies.set(TOKEN_COOKIE, data.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: data.expiresIn,
  });
  return response;
}
