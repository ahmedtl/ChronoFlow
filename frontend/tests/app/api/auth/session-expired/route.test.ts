/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/auth/session-expired/route";

describe("GET /api/auth/session-expired", () => {
  it("clears the token cookie and redirects to the login page", () => {
    const response = GET(
      new NextRequest("http://localhost:3000/api/auth/session-expired")
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/auth/login");
    expect(response.headers.get("set-cookie")).toContain("token=;");
  });
});
