import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const TOKEN_COOKIE = "token";
const PROTECTED_ROUTES = ["/dashboard"];
const AUTH_ROUTES = ["/auth/login", "/auth/signup", "/auth/thank-you"];

// UX-only check: the proxy cannot verify the signature (the secret stays on
// the backend), but it can read the exp claim to catch expired tokens early.
// Real enforcement happens on the backend, which returns 401.
function isTokenActive(token: string): boolean {
  const payloadPart = token.split(".")[1];
  if (!payloadPart) return false;
  try {
    const payload = JSON.parse(
      atob(payloadPart.replace(/-/g, "+").replace(/_/g, "/"))
    );
    return typeof payload.exp === "number" && payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  const isAuthenticated = token !== undefined && isTokenActive(token);

  const isProtectedRoute = PROTECTED_ROUTES.some((route) =>
    pathname.startsWith(route)
  );
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  if (isProtectedRoute && !isAuthenticated) {
    return redirectToLogin(request);
  }

  if (isAuthRoute && isAuthenticated) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (pathname === "/") {
    return isAuthenticated
      ? NextResponse.redirect(new URL("/dashboard", request.url))
      : redirectToLogin(request);
  }

  return NextResponse.next();
}

function redirectToLogin(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/auth/login", request.url));
  if (request.cookies.has(TOKEN_COOKIE)) {
    response.cookies.delete(TOKEN_COOKIE);
  }
  return response;
}

export const config = {
  matcher: ["/", "/dashboard/:path*", "/auth/:path*"],
};
