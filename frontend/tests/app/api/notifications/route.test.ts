/**
 * @jest-environment node
 */
import { GET } from "@/app/api/notifications/route";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => ({ name, value: "jwt-token" }),
  }),
}));

describe("/api/notifications route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("GET forwards to the backend notifications endpoint", async () => {
    const notifications = [
      {
        id: 1,
        projectId: 2,
        message: 'You have been added to the project "SE2"',
        isRead: false,
        createdAt: "2026-07-06T10:00:00Z",
      },
    ];
    mockedFetch.mockResolvedValue(Response.json(notifications));

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(notifications);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/notifications",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-token",
        }),
      })
    );
  });
});
