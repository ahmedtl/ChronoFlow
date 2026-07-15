/**
 * @jest-environment node
 */
import { NextResponse } from "next/server";
import { GET } from "@/app/api/projects/[id]/chat/messages/route";
import { proxyToBackend } from "@/services/backend-proxy";

jest.mock("@/services/backend-proxy");

const mockedProxy = proxyToBackend as jest.MockedFunction<typeof proxyToBackend>;

describe("/api/projects/[id]/chat/messages route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedProxy.mockResolvedValue(NextResponse.json([]));
  });

  it("proxies the project's chat messages", async () => {
    await GET(
      new Request("http://localhost:3000/api/projects/7/chat/messages"),
      { params: Promise.resolve({ id: "7" }) }
    );

    expect(mockedProxy).toHaveBeenCalledWith(
      "/api/projects/7/chat/messages",
      { method: "GET" }
    );
  });

  it("forwards the encoded 'before' cursor when paginating", async () => {
    await GET(
      new Request(
        "http://localhost:3000/api/projects/7/chat/messages?before=2026-01-01T00:00:00Z"
      ),
      { params: Promise.resolve({ id: "7" }) }
    );

    expect(mockedProxy).toHaveBeenCalledWith(
      "/api/projects/7/chat/messages?before=2026-01-01T00%3A00%3A00Z",
      { method: "GET" }
    );
  });
});
