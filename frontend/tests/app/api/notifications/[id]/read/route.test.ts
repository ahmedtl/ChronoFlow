/**
 * @jest-environment node
 */
import { PUT } from "@/app/api/notifications/[id]/read/route";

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

describe("/api/notifications/[id]/read route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("PUT forwards to the backend mark-as-read endpoint", async () => {
    const notification = {
      id: 5,
      projectId: 2,
      message: 'You have been added to the project "SE2"',
      isRead: true,
      createdAt: "2026-07-06T10:00:00Z",
    };
    mockedFetch.mockResolvedValue(Response.json(notification));

    const request = new Request(
      "http://localhost:3000/api/notifications/5/read",
      { method: "PUT" }
    );
    const response = await PUT(request, routeContext("5"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(notification);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/notifications/5/read",
      expect.objectContaining({
        method: "PUT",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-token",
        }),
      })
    );
  });

  it("passes a backend 404 through for another user's notification", async () => {
    mockedFetch.mockResolvedValue(
      Response.json(
        { errors: { notification: "Notification not found" } },
        { status: 404 }
      )
    );

    const request = new Request(
      "http://localhost:3000/api/notifications/99/read",
      { method: "PUT" }
    );
    const response = await PUT(request, routeContext("99"));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      errors: { notification: "Notification not found" },
    });
  });
});
