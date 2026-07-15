/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

function fakeJwt(expiresInSeconds: number) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: "john@example.com",
      exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
    })
  ).toString("base64url");
  return `header.${payload}.signature`;
}

function makeRequest(path: string, token?: string) {
  const headers = new Headers();
  if (token) headers.set("cookie", `token=${token}`);
  return new NextRequest(new URL(path, "http://localhost:3000"), { headers });
}

describe("proxy", () => {
  it("redirects unauthenticated users away from /dashboard", () => {
    const response = proxy(makeRequest("/dashboard"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/auth/login");
  });

  it("allows authenticated users to access /dashboard", () => {
    const response = proxy(makeRequest("/dashboard", fakeJwt(3600)));

    expect(response.headers.get("location")).toBeNull();
  });

  it("treats an expired token as unauthenticated and clears the cookie", () => {
    const response = proxy(makeRequest("/dashboard", fakeJwt(-60)));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/auth/login");
    expect(response.headers.get("set-cookie")).toContain("token=;");
  });

  it("treats a malformed token as unauthenticated", () => {
    const response = proxy(makeRequest("/dashboard", "not-a-jwt"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/auth/login");
  });

  it.each(["/auth/login", "/auth/signup", "/auth/thank-you"])(
    "redirects authenticated users away from %s",
    (path) => {
      const response = proxy(makeRequest(path, fakeJwt(3600)));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("http://localhost:3000/dashboard");
    }
  );

  it("allows unauthenticated users to access the login page", () => {
    const response = proxy(makeRequest("/auth/login"));

    expect(response.headers.get("location")).toBeNull();
  });

  it("redirects root to the timer page when authenticated", () => {
    const response = proxy(makeRequest("/", fakeJwt(3600)));

    expect(response.headers.get("location")).toBe("http://localhost:3000/dashboard");
  });

  it("redirects root to the login page when not authenticated", () => {
    const response = proxy(makeRequest("/"));

    expect(response.headers.get("location")).toBe("http://localhost:3000/auth/login");
  });
});
