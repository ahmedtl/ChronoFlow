/**
 * @jest-environment node
 */
import { GET } from "@/app/api/dashboard/activity/route";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => ({ name, value: "jwt-token" }),
  }),
}));

describe("/api/dashboard/activity route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("GET forwards the time zone to the backend activity endpoint", async () => {
    const activity = [
      { date: "2026-07-06", totalTimeMs: 20520000, taskCount: 3 },
    ];
    mockedFetch.mockResolvedValue(Response.json(activity));

    const request = new Request(
      "http://localhost:3000/api/dashboard/activity?timeZone=Europe/Berlin"
    );
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(activity);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/dashboard/activity?timeZone=Europe%2FBerlin",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-token",
        }),
      })
    );
  });

  it("GET works without a time zone parameter", async () => {
    mockedFetch.mockResolvedValue(Response.json([]));

    const request = new Request("http://localhost:3000/api/dashboard/activity");
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/dashboard/activity",
      expect.anything()
    );
  });
});
