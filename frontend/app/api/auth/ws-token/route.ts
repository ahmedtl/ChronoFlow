import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { ApiErrorResponse } from "@/types/auth";

const TOKEN_COOKIE = "token";

/**
 * Hands the JWT from the httpOnly cookie to the browser so it can
 * authenticate the direct WebSocket (STOMP) connection to the backend,
 * which cannot carry cookies or custom headers on the handshake.
 */
export async function GET() {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json<ApiErrorResponse>(
      { errors: { form: "Your session has expired. Please sign in again." } },
      { status: 401 }
    );
  }
  return NextResponse.json({ token });
}
