import { act, renderHook, waitFor } from "@testing-library/react";
import { Client } from "@stomp/stompjs";
import { useProjectChat } from "@/hooks/use-project-chat";
import { getChatMessages, getWsToken } from "@/services/chat-service";
import type { ChatMessage } from "@/types/chat";

jest.mock("@stomp/stompjs", () => ({ Client: jest.fn() }));
jest.mock("@/services/chat-service");

const mockedClient = Client as unknown as jest.Mock;
const mockedGetChatMessages = getChatMessages as jest.MockedFunction<
  typeof getChatMessages
>;
const mockedGetWsToken = getWsToken as jest.MockedFunction<typeof getWsToken>;

type StompConfig = {
  brokerURL: string;
  connectHeaders: Record<string, string>;
  onConnect: () => void;
};

function message(id: number, text = `message ${id}`): ChatMessage {
  return {
    id,
    message: text,
    projectId: 1,
    senderId: 7,
    senderFirstName: "John",
    senderLastName: "Doe",
    createdAt: "2026-07-06T10:00:00Z",
  };
}

describe("useProjectChat", () => {
  let clientConfig: StompConfig;
  const clientInstance = {
    activate: jest.fn(),
    deactivate: jest.fn().mockResolvedValue(undefined),
    publish: jest.fn(),
    subscribe: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockedClient.mockImplementation((config: StompConfig) => {
      clientConfig = config;
      return clientInstance;
    });
    mockedGetWsToken.mockResolvedValue({ ok: true, data: { token: "jwt" } });
    mockedGetChatMessages.mockResolvedValue({ ok: true, data: [] });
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

  it("loads the latest page of messages initially", async () => {
    const page = Array.from({ length: 10 }, (_, i) => message(i + 1));
    mockedGetChatMessages.mockResolvedValue({ ok: true, data: page });

    const { result } = renderHook(() => useProjectChat(1, true));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockedGetChatMessages).toHaveBeenCalledWith(1);
    expect(result.current.messages).toHaveLength(10);
    expect(result.current.hasMore).toBe(true);
  });

  it("reports no more history when the first page is short", async () => {
    mockedGetChatMessages.mockResolvedValue({ ok: true, data: [message(1)] });

    const { result } = renderHook(() => useProjectChat(1, true));

    await waitFor(() => expect(result.current.messages).toHaveLength(1));
    expect(result.current.hasMore).toBe(false);
  });

  it("connects with the JWT and subscribes to the project's topic", async () => {
    const { result } = renderHook(() => useProjectChat(1, true));

    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());
    expect(clientConfig.connectHeaders).toEqual({ Authorization: "Bearer jwt" });
    expect(clientConfig.brokerURL).toBe("ws://localhost:8080/ws");

    const [topic] = await connect();
    expect(topic).toBe("/topic/projects/1/chat");
    expect(result.current.isConnected).toBe(true);
  });

  it("appends incoming messages and ignores duplicates", async () => {
    const { result } = renderHook(() => useProjectChat(1, true));
    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());
    const [, onMessage] = await connect();

    await act(async () => {
      onMessage({ body: JSON.stringify(message(5, "hello")) });
      onMessage({ body: JSON.stringify(message(5, "hello")) });
    });

    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0].message).toBe("hello");
  });

  it("prepends older messages using the oldest message id as cursor", async () => {
    const latest = Array.from({ length: 10 }, (_, i) => message(i + 11));
    mockedGetChatMessages.mockResolvedValueOnce({ ok: true, data: latest });

    const { result } = renderHook(() => useProjectChat(1, true));
    await waitFor(() => expect(result.current.messages).toHaveLength(10));

    const older = Array.from({ length: 3 }, (_, i) => message(i + 8));
    mockedGetChatMessages.mockResolvedValueOnce({ ok: true, data: older });

    await act(async () => {
      await result.current.loadOlder();
    });

    expect(mockedGetChatMessages).toHaveBeenLastCalledWith(1, 11);
    expect(result.current.messages.map((m) => m.id)).toEqual([
      8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
    ]);
    expect(result.current.hasMore).toBe(false);
  });

  it("publishes sent messages to the project's destination", async () => {
    const { result } = renderHook(() => useProjectChat(1, true));
    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());
    await connect();

    act(() => {
      result.current.send("Hello team");
    });

    expect(clientInstance.publish).toHaveBeenCalledWith({
      destination: "/app/projects/1/chat",
      body: JSON.stringify({ message: "Hello team" }),
    });
  });

  it("disconnects when unmounted", async () => {
    const { unmount } = renderHook(() => useProjectChat(1, true));
    await waitFor(() => expect(clientInstance.activate).toHaveBeenCalled());

    unmount();

    expect(clientInstance.deactivate).toHaveBeenCalled();
  });

  it("does nothing while disabled", () => {
    renderHook(() => useProjectChat(1, false));

    expect(mockedGetChatMessages).not.toHaveBeenCalled();
    expect(mockedGetWsToken).not.toHaveBeenCalled();
  });
});
