/**
 * @jest-environment node
 */
import { PUT } from "@/app/api/user/timezone/route";

const mockedFetch = jest.fn();
global.fetch = mockedFetch;

let mockToken: string | undefined;

jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      mockToken !== undefined ? { name, value: mockToken } : undefined,
  }),
}));

describe("/api/user/timezone route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockToken = "jwt-token";
  });

  it("PUT forwards the zone to the backend and returns the updated user", async () => {
    const updatedUser = {
      id: 1,
      firstName: "John",
      lastName: "Doe",
      email: "john@example.com",
      preferredTimeZone: "Europe/Berlin",
    };
    mockedFetch.mockResolvedValue(Response.json(updatedUser));

    const response = await PUT(
      new Request("http://localhost:3000/api/user/timezone", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredTimeZone: "Europe/Berlin" }),
      })
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(updatedUser);
    const [url, init] = mockedFetch.mock.calls[0];
    expect(url).toBe("http://localhost:8080/api/users/me/timezone");
    expect(init.method).toBe("PUT");
    expect(init.headers.Authorization).toBe("Bearer jwt-token");
    expect(JSON.parse(init.body).preferredTimeZone).toBe("Europe/Berlin");
  });

  it("returns 401 without calling the backend when no token cookie exists", async () => {
    mockToken = undefined;

    const response = await PUT(
      new Request("http://localhost:3000/api/user/timezone", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferredTimeZone: "Europe/Berlin" }),
      })
    );

    expect(response.status).toBe(401);
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});
