/**
 * @jest-environment node
 */
import { GET, POST } from "@/app/api/projects/route";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

let mockToken: string | undefined;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mockToken !== undefined ? { name, value: mockToken } : undefined,
  }),
}));

describe("/api/projects route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockToken = "jwt-token";
  });

  it("GET forwards the token and returns the backend projects", async () => {
    const projects = [{ id: 1, name: "University", parentProjectId: null }];
    mockedFetch.mockResolvedValue(Response.json(projects));

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(projects);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/projects",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-token",
        }),
      })
    );
  });

  it("POST forwards the body and passes the created project through", async () => {
    const created = { id: 2, name: "SE2", parentProjectId: 1 };
    mockedFetch.mockResolvedValue(Response.json(created, { status: 201 }));

    const request = new Request("http://localhost:3000/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "SE2", parentProjectId: 1 }),
    });
    const response = await POST(request);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(created);
    const [, init] = mockedFetch.mock.calls[0];
    expect(JSON.parse(init.body)).toEqual({ name: "SE2", parentProjectId: 1 });
  });

  it("passes backend errors through with their status", async () => {
    mockedFetch.mockResolvedValue(
      Response.json(
        { errors: { name: "Project name is required" } },
        { status: 400 }
      )
    );

    const request = new Request("http://localhost:3000/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "", parentProjectId: null }),
    });
    const response = await POST(request);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      errors: { name: "Project name is required" },
    });
  });

  it("returns 401 without calling the backend when no token cookie exists", async () => {
    mockToken = undefined;

    const response = await GET();

    expect(response.status).toBe(401);
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it("returns 502 when the backend is unreachable", async () => {
    mockedFetch.mockRejectedValue(new Error("connection refused"));

    const response = await GET();

    expect(response.status).toBe(502);
  });
});
