import { getDailyActivity } from "@/services/dashboard-service";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

function jsonResponse(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

describe("dashboard-service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("getDailyActivity fetches the aggregates for the given time zone", async () => {
    const activity = [
      { date: "2026-07-06", totalTimeMs: 20520000, taskCount: 3 },
    ];
    mockedFetch.mockResolvedValue(jsonResponse(activity));

    const result = await getDailyActivity("Europe/Berlin");

    expect(result).toEqual({ ok: true, data: activity });
    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/dashboard/activity?timeZone=Europe%2FBerlin",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("getDailyActivity returns the backend errors on failure", async () => {
    mockedFetch.mockResolvedValue(
      jsonResponse({ errors: { preferredTimeZone: "Unknown time zone" } }, 400)
    );

    const result = await getDailyActivity("Mars/Olympus");

    expect(result).toEqual({
      ok: false,
      errors: { preferredTimeZone: "Unknown time zone" },
    });
  });
});
