/**
 * @jest-environment node
 */
import { PUT } from "@/app/api/user/password/route";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

let mockToken: string | undefined;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mockToken !== undefined ? { name, value: mockToken } : undefined,
  }),
}));

function request() {
  return new Request("http://localhost:3000/api/user/password", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      currentPassword: "old-password",
      newPassword: "new-password",
    }),
  });
}

describe("/api/user/password route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockToken = "jwt-token";
  });

  it("forwards the change to the backend and returns 204 on success", async () => {
    mockedFetch.mockResolvedValue(new Response(null, { status: 204 }));

    const response = await PUT(request());

    expect(response.status).toBe(204);
    const [url, init] = mockedFetch.mock.calls[0];
    expect(url).toBe("http://localhost:8080/api/users/me/password");
    expect(init.headers.Authorization).toBe("Bearer jwt-token");
    expect(JSON.parse(init.body).newPassword).toBe("new-password");
  });

  it("passes a backend validation error through with its status", async () => {
    mockedFetch.mockResolvedValue(
      Response.json(
        { errors: { currentPassword: "Current password is incorrect" } },
        { status: 400 }
      )
    );

    const response = await PUT(request());

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      errors: { currentPassword: "Current password is incorrect" },
    });
  });

  it("returns 401 without calling the backend when no token cookie exists", async () => {
    mockToken = undefined;

    const response = await PUT(request());

    expect(response.status).toBe(401);
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it("returns 502 when the backend is unreachable", async () => {
    mockedFetch.mockRejectedValue(new Error("network down"));

    const response = await PUT(request());

    expect(response.status).toBe(502);
  });
});
