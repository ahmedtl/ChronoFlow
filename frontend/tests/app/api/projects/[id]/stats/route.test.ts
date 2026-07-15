/**
 * @jest-environment node
 */
import { GET } from "@/app/api/projects/[id]/stats/route";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => ({ name, value: "jwt-token" }),
  }),
}));

describe("/api/projects/[id]/stats route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("GET forwards to the backend stats endpoint", async () => {
    mockedFetch.mockResolvedValue(
      Response.json({ totalTrackedTimeMs: 3600000, taskCount: 2 })
    );

    const request = new Request(
      "http://localhost:3000/api/projects/1/stats"
    );
    const response = await GET(request, {
      params: Promise.resolve({ id: "1" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      totalTrackedTimeMs: 3600000,
      taskCount: 2,
    });
    expect(mockedFetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/projects/1/stats",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer jwt-token",
        }),
      })
    );
  });
});
