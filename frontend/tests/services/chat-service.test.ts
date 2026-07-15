import { getChatMessages, getWsToken } from "@/services/chat-service";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

function jsonResponse(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

describe("chat-service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("getChatMessages fetches the latest page of a project's chat", async () => {
    const messages = [{ id: 1, message: "Hello" }];
    mockedFetch.mockResolvedValue(jsonResponse(messages));

    const result = await getChatMessages(1);

    expect(result).toEqual({ ok: true, data: messages });
    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/projects/1/chat/messages",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("getChatMessages passes the cursor when loading older messages", async () => {
    mockedFetch.mockResolvedValue(jsonResponse([]));

    await getChatMessages(1, 42);

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/projects/1/chat/messages?before=42",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("getChatMessages returns the backend errors on failure", async () => {
    mockedFetch.mockResolvedValue(
      jsonResponse({ errors: { project: "You do not have access to this project" } }, 403)
    );

    const result = await getChatMessages(1);

    expect(result).toEqual({
      ok: false,
      errors: { project: "You do not have access to this project" },
    });
  });

  it("getWsToken fetches the WebSocket token", async () => {
    mockedFetch.mockResolvedValue(jsonResponse({ token: "jwt-token" }));

    const result = await getWsToken();

    expect(result).toEqual({ ok: true, data: { token: "jwt-token" } });
    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/auth/ws-token",
      expect.objectContaining({ method: "GET" })
    );
  });
});
