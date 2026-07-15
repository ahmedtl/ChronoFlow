export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  preferredTimeZone: string | null;
}

export interface UpdateTimeZoneRequest {
  preferredTimeZone: string;
}

export interface RegisterRequest {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export type RegisterResponse = User;

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ApiErrorResponse {
  errors: Record<string, string>;
}
