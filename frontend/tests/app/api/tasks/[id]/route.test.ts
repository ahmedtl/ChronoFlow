/**
 * @jest-environment node
 */
import { DELETE, PUT } from "@/app/api/tasks/[id]/route";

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

describe("/api/tasks/[id] route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("PUT forwards the body to the backend task endpoint", async () => {
    const updated = {
      id: 2,
      name: "Write final report",
      startTime: "2026-07-04T09:00:00Z",
      endTime: "2026-07-04T10:00:00Z",
      projectIds: [6],
    };
    mockedFetch.mockResolvedValue(Response.json(updated));

    const request = new Request("http://localhost:3000/api/tasks/2", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Write final report",
        startTime: "2026-07-04T09:00:00Z",
        endTime: "2026-07-04T10:00:00Z",
        projectIds: [6],
      }),
    });
    const response = await PUT(request, routeContext("2"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(updated);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/tasks/2",
      expect.objectContaining({ method: "PUT" })
    );
  });

  it("DELETE returns 204 when the backend deletes the task", async () => {
    mockedFetch.mockResolvedValue(new Response(null, { status: 204 }));

    const request = new Request("http://localhost:3000/api/tasks/2", {
      method: "DELETE",
    });
    const response = await DELETE(request, routeContext("2"));

    expect(response.status).toBe(204);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/tasks/2",
      expect.objectContaining({ method: "DELETE" })
    );
  });
});
