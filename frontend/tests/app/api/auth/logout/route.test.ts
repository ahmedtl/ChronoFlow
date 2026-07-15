/**
 * @jest-environment node
 */
import { POST } from "@/app/api/auth/logout/route";

describe("/api/auth/logout route", () => {
  it("clears the token cookie and returns ok", async () => {
    const response = await POST();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    // A deletion is expressed as a Set-Cookie that expires the token.
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("token=");
    expect(response.cookies.get("token")?.value).toBe("");
  });
});
