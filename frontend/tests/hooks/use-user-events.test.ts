import { act, renderHook, waitFor } from "@testing-library/react";
import { Client } from "@stomp/stompjs";
import { useUserEvents } from "@/hooks/use-user-events";
import { getWsToken } from "@/services/chat-service";
import { useAuthStore } from "@/store/auth-store";

jest.mock("@stomp/stompjs", () => ({ Client: jest.fn() }));
jest.mock("@/services/chat-service");

const mockedClient = Client as unknown as jest.Mock;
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

describe("useUserEvents", () => {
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
  });

  it("connects with the JWT and subscribes to the user's events topic", async () => {
    renderHook(() => useUserEvents(jest.fn()));

    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());
    expect(clientConfig.connectHeaders).toEqual({ Authorization: "Bearer jwt" });

    act(() => {
      clientConfig.onConnect();
    });

    expect(clientInstance.subscribe).toHaveBeenCalledWith(
      "/topic/users/7/events",
      expect.any(Function)
    );
  });

  it("forwards events to the callback", async () => {
    const onEvent = jest.fn();
    renderHook(() => useUserEvents(onEvent));
    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());
    act(() => {
      clientConfig.onConnect();
    });
    const [, onMessage] = clientInstance.subscribe.mock.calls[0] as [
      string,
      (frame: { body: string }) => void,
    ];

    onMessage({ body: JSON.stringify({ type: "TASKS_CHANGED" }) });

    expect(onEvent).toHaveBeenCalledWith({ type: "TASKS_CHANGED" });
  });

  it("does nothing when no user is authenticated", () => {
    useAuthStore.setState({ user: null });

    renderHook(() => useUserEvents(jest.fn()));

    expect(mockedGetWsToken).not.toHaveBeenCalled();
    expect(mockedClient).not.toHaveBeenCalled();
  });

  it("disconnects on unmount", async () => {
    const { unmount } = renderHook(() => useUserEvents(jest.fn()));
    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());

    unmount();

    expect(clientInstance.deactivate).toHaveBeenCalled();
  });
});
