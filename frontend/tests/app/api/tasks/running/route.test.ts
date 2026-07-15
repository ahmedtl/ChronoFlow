/**
 * @jest-environment node
 */
import { NextResponse } from "next/server";
import { GET } from "@/app/api/tasks/running/route";
import { proxyToBackend } from "@/services/backend-proxy";

jest.mock("@/services/backend-proxy");

const mockedProxy = proxyToBackend as jest.MockedFunction<typeof proxyToBackend>;

describe("/api/tasks/running route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedProxy.mockResolvedValue(NextResponse.json(null));
  });

  it("proxies the running-task request to the backend", async () => {
    await GET();

    expect(mockedProxy).toHaveBeenCalledWith("/api/tasks/running", {
      method: "GET",
    });
  });
});
