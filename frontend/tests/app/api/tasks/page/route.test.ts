/**
 * @jest-environment node
 */
import { NextResponse } from "next/server";
import { GET } from "@/app/api/tasks/page/route";
import { proxyToBackend } from "@/services/backend-proxy";

jest.mock("@/services/backend-proxy");

const mockedProxy = proxyToBackend as jest.MockedFunction<typeof proxyToBackend>;

describe("/api/tasks/page route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedProxy.mockResolvedValue(NextResponse.json({}));
  });

  it("forwards the query string to the backend paged endpoint", async () => {
    await GET(
      new Request("http://localhost:3000/api/tasks/page?scope=own&page=1")
    );

    expect(mockedProxy).toHaveBeenCalledWith(
      "/api/tasks/page?scope=own&page=1",
      { method: "GET" }
    );
  });
});
