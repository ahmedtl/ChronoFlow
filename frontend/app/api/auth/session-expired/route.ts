import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/auth/login", request.url));
  response.cookies.delete("token");
  return response;
}
