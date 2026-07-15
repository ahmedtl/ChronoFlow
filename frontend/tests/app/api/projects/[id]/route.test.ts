/**
 * @jest-environment node
 */
import { DELETE, PUT } from "@/app/api/projects/[id]/route";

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

describe("/api/projects/[id] route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("PUT forwards the body to the backend project endpoint", async () => {
    const updated = { id: 2, name: "SE2 Lecture", parentProjectId: 1 };
    mockedFetch.mockResolvedValue(Response.json(updated));

    const request = new Request("http://localhost:3000/api/projects/2", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "SE2 Lecture", parentProjectId: 1 }),
    });
    const response = await PUT(request, routeContext("2"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(updated);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/projects/2",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-token",
        }),
      })
    );
  });

  it("DELETE returns 204 when the backend deletes the project", async () => {
    mockedFetch.mockResolvedValue(new Response(null, { status: 204 }));

    const request = new Request("http://localhost:3000/api/projects/2", {
      method: "DELETE",
    });
    const response = await DELETE(request, routeContext("2"));

    expect(response.status).toBe(204);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/projects/2",
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("passes a backend 404 through", async () => {
    mockedFetch.mockResolvedValue(
      Response.json(
        { errors: { project: "Project not found" } },
        { status: 404 }
      )
    );

    const request = new Request("http://localhost:3000/api/projects/99", {
      method: "DELETE",
    });
    const response = await DELETE(request, routeContext("99"));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      errors: { project: "Project not found" },
    });
  });
});
