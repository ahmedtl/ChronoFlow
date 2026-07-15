/**
 * @jest-environment node
 */
import { POST } from "@/app/api/projects/[id]/share/route";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => ({ name, value: "jwt-token" }),
  }),
}));

function routeContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("/api/projects/[id]/share route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("POST forwards the email to the backend share endpoint", async () => {
    const shared = { id: 2, name: "SE2", parentProjectId: null, members: [] };
    mockedFetch.mockResolvedValue(Response.json(shared));

    const request = new Request("http://localhost:3000/api/projects/2/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "jane@example.com" }),
    });
    const response = await POST(request, routeContext("2"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(shared);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/projects/2/share",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-token",
        }),
        body: JSON.stringify({ email: "jane@example.com" }),
      })
    );
  });

  it("passes a backend 404 through when the user is unknown", async () => {
    mockedFetch.mockResolvedValue(
      Response.json({ errors: { email: "User not found" } }, { status: 404 })
    );

    const request = new Request("http://localhost:3000/api/projects/2/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ghost@example.com" }),
    });
    const response = await POST(request, routeContext("2"));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      errors: { email: "User not found" },
    });
  });
});
