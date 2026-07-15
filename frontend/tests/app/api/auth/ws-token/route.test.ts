/**
 * @jest-environment node
 */
import { GET } from "@/app/api/auth/ws-token/route";

let mockToken: string | undefined;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mockToken !== undefined ? { name, value: mockToken } : undefined,
  }),
}));

describe("/api/auth/ws-token route", () => {
  beforeEach(() => {
    mockToken = "jwt-token";
  });

  it("hands the JWT from the cookie to the browser", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ token: "jwt-token" });
  });

  it("returns 401 when no token cookie exists", async () => {
    mockToken = undefined;

    const response = await GET();

    expect(response.status).toBe(401);
    expect(await response.json()).toHaveProperty("errors.form");
  });
});
