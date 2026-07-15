/**
 * @jest-environment node
 */
import { POST } from "@/app/api/auth/login/route";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

function loginRequest() {
  return new Request("http://localhost:3000/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "john@example.com", password: "plainPassword123" }),
  });
}

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("sets an httpOnly cookie whose lifetime matches the backend expiresIn", async () => {
    mockedFetch.mockResolvedValue(
      Response.json({
        token: "jwt-token",
        expiresIn: 86400,
        user: { id: 1, firstName: "John", lastName: "Doe", email: "john@example.com" },
      })
    );

    const response = await POST(loginRequest());
    const setCookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(200);
    expect(setCookie).toContain("token=jwt-token");
    expect(setCookie).toContain("Max-Age=86400");
    expect(setCookie.toLowerCase()).toContain("httponly");

    const body = await response.json();
    expect(body).toEqual({
      user: { id: 1, firstName: "John", lastName: "Doe", email: "john@example.com" },
    });
  });

  it("passes backend errors through with their status", async () => {
    mockedFetch.mockResolvedValue(
      Response.json(
        { errors: { form: "Invalid email or password" } },
        { status: 401 }
      )
    );

    const response = await POST(loginRequest());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      errors: { form: "Invalid email or password" },
    });
  });

  it("returns 502 when the backend is unreachable", async () => {
    mockedFetch.mockRejectedValue(new Error("connection refused"));

    const response = await POST(loginRequest());

    expect(response.status).toBe(502);
  });
});
