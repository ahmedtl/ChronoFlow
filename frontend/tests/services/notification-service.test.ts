import {
  getNotifications,
  markNotificationRead,
} from "@/services/notification-service";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

function jsonResponse(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

describe("notification-service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("getNotifications fetches the user's latest notifications", async () => {
    const notifications = [
      {
        id: 1,
        projectId: 2,
        message: 'You have been added to the project "University"',
        isRead: false,
        createdAt: "2026-07-06T10:00:00Z",
      },
    ];
    mockedFetch.mockResolvedValue(jsonResponse(notifications));

    const result = await getNotifications();

    expect(result).toEqual({ ok: true, data: notifications });
    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/notifications",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("markNotificationRead puts to the read endpoint", async () => {
    const notification = {
      id: 5,
      projectId: null,
      message: "hello",
      isRead: true,
      createdAt: "2026-07-06T10:00:00Z",
    };
    mockedFetch.mockResolvedValue(jsonResponse(notification));

    const result = await markNotificationRead(5);

    expect(result).toEqual({ ok: true, data: notification });
    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/notifications/5/read",
      expect.objectContaining({ method: "PUT" })
    );
  });

  it("returns the backend errors on failure", async () => {
    mockedFetch.mockResolvedValue(
      jsonResponse({ errors: { notification: "Notification not found" } }, 404)
    );

    const result = await markNotificationRead(99);

    expect(result).toEqual({
      ok: false,
      errors: { notification: "Notification not found" },
    });
  });

  it("returns a network error when the server is unreachable", async () => {
    mockedFetch.mockRejectedValue(new Error("offline"));

    const result = await getNotifications();

    expect(result).toEqual({
      ok: false,
      errors: { form: "Unable to reach the server. Please try again." },
    });
  });
});
