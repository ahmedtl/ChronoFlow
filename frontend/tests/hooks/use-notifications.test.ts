import { act, renderHook, waitFor } from "@testing-library/react";
import { Client } from "@stomp/stompjs";
import { useNotifications } from "@/hooks/use-notifications";
import { getWsToken } from "@/services/chat-service";
import {
  getNotifications,
  markNotificationRead,
} from "@/services/notification-service";
import { useAuthStore } from "@/store/auth-store";
import type { Notification } from "@/types/notification";

jest.mock("@stomp/stompjs", () => ({ Client: jest.fn() }));
jest.mock("@/services/chat-service");
jest.mock("@/services/notification-service");

const mockedClient = Client as unknown as jest.Mock;
const mockedGetNotifications = getNotifications as jest.MockedFunction<
  typeof getNotifications
>;
const mockedMarkNotificationRead = markNotificationRead as jest.MockedFunction<
  typeof markNotificationRead
>;
const mockedGetWsToken = getWsToken as jest.MockedFunction<typeof getWsToken>;

type StompConfig = {
  brokerURL: string;
  connectHeaders: Record<string, string>;
  onConnect: () => void;
};

const user = {
  id: 7,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  preferredTimeZone: null,
};

function notification(id: number, isRead = false): Notification {
  return {
    id,
    projectId: 1,
    message: `notification ${id}`,
    isRead,
    createdAt: "2026-07-06T10:00:00Z",
  };
}

describe("useNotifications", () => {
  let clientConfig: StompConfig;
  const clientInstance = {
    activate: jest.fn(),
    deactivate: jest.fn().mockResolvedValue(undefined),
    subscribe: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ user });
    mockedClient.mockImplementation((config: StompConfig) => {
      clientConfig = config;
      return clientInstance;
    });
    mockedGetWsToken.mockResolvedValue({ ok: true, data: { token: "jwt" } });
    mockedGetNotifications.mockResolvedValue({ ok: true, data: [] });
    mockedMarkNotificationRead.mockResolvedValue({
      ok: true,
      data: notification(1, true),
    });
  });

  async function connect() {
    await act(async () => {
      clientConfig.onConnect();
    });
    return clientInstance.subscribe.mock.calls[0] as [
      string,
      (frame: { body: string }) => void,
    ];
  }

  it("loads the latest notifications on mount", async () => {
    mockedGetNotifications.mockResolvedValue({
      ok: true,
      data: [notification(2), notification(1, true)],
    });

    const { result } = renderHook(() => useNotifications());

    await waitFor(() => expect(result.current.notifications).toHaveLength(2));
    expect(result.current.unreadCount).toBe(1);
  });

  it("connects with the JWT and subscribes to the user's topic", async () => {
    renderHook(() => useNotifications());

    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());
    expect(clientConfig.connectHeaders).toEqual({ Authorization: "Bearer jwt" });
    expect(clientConfig.brokerURL).toBe("ws://localhost:8080/ws");

    const [destination] = await connect();
    expect(destination).toBe("/topic/users/7/notifications");
  });

  it("prepends notifications received over the WebSocket", async () => {
    mockedGetNotifications.mockResolvedValue({
      ok: true,
      data: [notification(1)],
    });
    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());
    const [, onMessage] = await connect();

    act(() => {
      onMessage({ body: JSON.stringify(notification(2)) });
    });

    expect(result.current.notifications.map((n) => n.id)).toEqual([2, 1]);
    expect(result.current.unreadCount).toBe(2);
  });

  it("keeps only the latest 10 notifications", async () => {
    const initial = Array.from({ length: 10 }, (_, i) => notification(i + 1));
    mockedGetNotifications.mockResolvedValue({ ok: true, data: initial });
    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());
    const [, onMessage] = await connect();

    act(() => {
      onMessage({ body: JSON.stringify(notification(11)) });
    });

    expect(result.current.notifications).toHaveLength(10);
    expect(result.current.notifications[0].id).toBe(11);
  });

  it("ignores duplicate notifications", async () => {
    mockedGetNotifications.mockResolvedValue({
      ok: true,
      data: [notification(1)],
    });
    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());
    const [, onMessage] = await connect();

    act(() => {
      onMessage({ body: JSON.stringify(notification(1)) });
    });

    expect(result.current.notifications).toHaveLength(1);
  });

  it("marks a notification as read immediately and calls the backend", async () => {
    mockedGetNotifications.mockResolvedValue({
      ok: true,
      data: [notification(1)],
    });
    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.notifications).toHaveLength(1));

    act(() => {
      result.current.markAsRead(1);
    });

    expect(result.current.notifications[0].isRead).toBe(true);
    expect(result.current.unreadCount).toBe(0);
    expect(mockedMarkNotificationRead).toHaveBeenCalledWith(1);
  });

  it("re-fetches when a project deletion purges notifications on the backend", async () => {
    mockedGetNotifications.mockResolvedValue({
      ok: true,
      data: [notification(1)],
    });
    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.notifications).toHaveLength(1));
    await act(async () => {
      clientConfig.onConnect();
    });

    const [destination, onEvent] = clientInstance.subscribe.mock.calls[1] as [
      string,
      (frame: { body: string }) => void,
    ];
    expect(destination).toBe("/topic/users/7/events");

    // The notification's project was deleted, purging it on the backend
    mockedGetNotifications.mockResolvedValue({ ok: true, data: [] });

    await act(async () => {
      onEvent({ body: JSON.stringify({ type: "PROJECT_DELETED" }) });
    });

    expect(result.current.notifications).toHaveLength(0);
  });

  it("does not re-fetch for events other than a project deletion", async () => {
    mockedGetNotifications.mockResolvedValue({
      ok: true,
      data: [notification(1)],
    });
    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.notifications).toHaveLength(1));
    await act(async () => {
      clientConfig.onConnect();
    });
    const [, onEvent] = clientInstance.subscribe.mock.calls[1] as [
      string,
      (frame: { body: string }) => void,
    ];

    mockedGetNotifications.mockClear();
    await act(async () => {
      onEvent({ body: JSON.stringify({ type: "TASKS_CHANGED" }) });
    });

    expect(mockedGetNotifications).not.toHaveBeenCalled();
  });

  it("does nothing when no user is authenticated", () => {
    useAuthStore.setState({ user: null });

    renderHook(() => useNotifications());

    expect(mockedGetNotifications).not.toHaveBeenCalled();
    expect(mockedClient).not.toHaveBeenCalled();
  });

  it("disconnects on unmount", async () => {
    const { unmount } = renderHook(() => useNotifications());
    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());

    unmount();

    expect(clientInstance.deactivate).toHaveBeenCalled();
  });
});
