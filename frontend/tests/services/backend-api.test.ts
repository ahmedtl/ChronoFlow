/**
 * @jest-environment node
 */
import { backendFetch } from "@/services/backend-api";
import { redirect } from "next/navigation";

const getCookie = jest.fn();

jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({ get: getCookie })),
}));

jest.mock("next/navigation", () => ({
  // The real redirect throws to abort rendering; mimic that.
  redirect: jest.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

describe("backendFetch", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("forwards the token cookie as a Bearer header", async () => {
    getCookie.mockReturnValue({ name: "token", value: "jwt-token" });
    mockedFetch.mockResolvedValue(new Response(null, { status: 200 }));

    await backendFetch("/api/projects");

    const [url, init] = mockedFetch.mock.calls[0];
    expect(url).toBe("http://localhost:8080/api/projects");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer jwt-token");
  });

  it("sends no Authorization header when there is no token cookie", async () => {
    getCookie.mockReturnValue(undefined);
    mockedFetch.mockResolvedValue(new Response(null, { status: 200 }));

    await backendFetch("/api/projects");

    const [, init] = mockedFetch.mock.calls[0];
    expect(new Headers(init.headers).get("Authorization")).toBeNull();
  });

  it("returns the backend response on success", async () => {
    getCookie.mockReturnValue({ name: "token", value: "jwt-token" });
    mockedFetch.mockResolvedValue(new Response(null, { status: 200 }));

    const response = await backendFetch("/api/projects");

    expect(response.status).toBe(200);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("redirects to the session-expired route when the backend returns 401", async () => {
    getCookie.mockReturnValue({ name: "token", value: "rejected-token" });
    mockedFetch.mockResolvedValue(new Response(null, { status: 401 }));

    await expect(backendFetch("/api/projects")).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/api/auth/session-expired");
  });
});
