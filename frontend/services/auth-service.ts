import type {
  ApiErrorResponse,
  ChangePasswordRequest,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  UpdateTimeZoneRequest,
  User,
} from "@/types/auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: Record<string, string> };

async function sendJson<T>(
  method: string,
  url: string,
  body: unknown
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return {
      ok: false,
      errors: { form: "Unable to reach the server. Please try again." },
    };
  }

  if (response.ok) {
    const data =
      response.status === 204 ? (null as T) : ((await response.json()) as T);
    return { ok: true, data };
  }

  const errorBody = (await response.json().catch(() => null)) as ApiErrorResponse | null;
  return {
    ok: false,
    errors: errorBody?.errors ?? { form: "Something went wrong. Please try again." },
  };
}

export type RegisterResult = ApiResult<RegisterResponse>;
export type LoginResult = ApiResult<LoginResponse>;

export function registerUser(request: RegisterRequest): Promise<RegisterResult> {
  return sendJson<RegisterResponse>("POST", `${API_URL}/api/auth/register`, request);
}

export function loginUser(request: LoginRequest): Promise<LoginResult> {
  return sendJson<LoginResponse>("POST", "/api/auth/login", request);
}

export function changePassword(
  request: ChangePasswordRequest
): Promise<ApiResult<null>> {
  return sendJson<null>("PUT", "/api/user/password", request);
}

export function updateTimeZone(
  request: UpdateTimeZoneRequest
): Promise<ApiResult<User>> {
  return sendJson<User>("PUT", "/api/user/timezone", request);
}
