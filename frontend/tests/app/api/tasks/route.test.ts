/**
 * @jest-environment node
 */
import { GET, POST } from "@/app/api/tasks/route";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

let mockToken: string | undefined;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mockToken !== undefined ? { name, value: mockToken } : undefined,
  }),
}));

describe("/api/tasks route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockToken = "jwt-token";
  });

  it("GET forwards the token and returns the backend tasks", async () => {
    const tasks = [
      {
        id: 1,
        name: "Write report",
        startTime: "2026-07-04T09:00:00Z",
        endTime: null,
        projectIds: [5],
      },
    ];
    mockedFetch.mockResolvedValue(Response.json(tasks));

    const response = await GET(new Request("http://localhost:3000/api/tasks"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(tasks);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/tasks",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-token",
        }),
      })
    );
  });

  it("GET forwards the scope query parameter to the backend", async () => {
    mockedFetch.mockResolvedValue(Response.json([]));

    await GET(new Request("http://localhost:3000/api/tasks?scope=own"));

    expect(mockedFetch.mock.calls[0][0]).toBe(
      "http://localhost:8080/api/tasks?scope=own"
    );
  });

  it("POST forwards the body and passes the created task through", async () => {
    const created = {
      id: 2,
      name: "Focus session",
      startTime: "2026-07-04T09:00:00Z",
      endTime: null,
      projectIds: [],
    };
    mockedFetch.mockResolvedValue(Response.json(created, { status: 201 }));

    const request = new Request("http://localhost:3000/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Focus session",
        startTime: "2026-07-04T09:00:00Z",
        endTime: null,
        projectIds: [],
      }),
    });
    const response = await POST(request);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(created);
    const [, init] = mockedFetch.mock.calls[0];
    expect(JSON.parse(init.body).name).toBe("Focus session");
  });

  it("returns 401 without calling the backend when no token cookie exists", async () => {
    mockToken = undefined;

    const response = await GET(new Request("http://localhost:3000/api/tasks"));

    expect(response.status).toBe(401);
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});
