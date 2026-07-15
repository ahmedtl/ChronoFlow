import { loginUser, registerUser } from "@/services/auth-service";

describe("registerUser", () => {
  const request = {
    firstName: "John",
    lastName: "Doe",
    email: "john@example.com",
    password: "plainPassword123",
  };

  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it("posts to the register endpoint and returns the created user on success", async () => {
    const responseBody = { id: 1, ...request };
    delete (responseBody as { password?: string }).password;

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => responseBody,
    });

    const result = await registerUser(request);

    expect(global.fetch).toHaveBeenCalledWith(
      "http://localhost:8080/api/auth/register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      }
    );
    expect(result).toEqual({ ok: true, data: responseBody });
  });

  it("returns the backend field errors when registration fails (e.g. duplicate email)", async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ errors: { email: "Email is already registered" } }),
    });

    const result = await registerUser(request);

    expect(result).toEqual({
      ok: false,
      errors: { email: "Email is already registered" },
    });
  });

  it("returns a generic error when the failure response has no parsable body", async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      json: async () => {
        throw new Error("invalid json");
      },
    });

    const result = await registerUser(request);

    expect(result.ok).toBe(false);
    expect((result as { errors: Record<string, string> }).errors.form).toBeTruthy();
  });

  it("returns a generic error when the request fails to reach the server", async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error("network down"));

    const result = await registerUser(request);

    expect(result.ok).toBe(false);
    expect((result as { errors: Record<string, string> }).errors.form).toBeTruthy();
  });
});

describe("loginUser", () => {
  const request = {
    email: "john@example.com",
    password: "plainPassword123",
  };

  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it("posts to our own /api/auth/login route (not the backend directly) and returns the user on success", async () => {
    const responseBody = {
      user: { id: 1, firstName: "John", lastName: "Doe", email: "john@example.com" },
    };

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => responseBody,
    });

    const result = await loginUser(request);

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/auth/login",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      }
    );
    expect(result).toEqual({ ok: true, data: responseBody });
  });

  it("returns the backend error when credentials are invalid", async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ errors: { form: "Invalid email or password" } }),
    });

    const result = await loginUser(request);

    expect(result).toEqual({
      ok: false,
      errors: { form: "Invalid email or password" },
    });
  });

  it("returns a generic error when the request fails to reach the server", async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error("network down"));

    const result = await loginUser(request);

    expect(result.ok).toBe(false);
    expect((result as { errors: Record<string, string> }).errors.form).toBeTruthy();
  });
});
