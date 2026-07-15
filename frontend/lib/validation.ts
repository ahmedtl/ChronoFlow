const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRequired(
  value: string,
  message: string
): string | undefined {
  return value.trim() ? undefined : message;
}

export function validateEmail(email: string): string | undefined {
  if (!email.trim()) return "Email is required";
  if (!EMAIL_REGEX.test(email)) return "Invalid email address";
  return undefined;
}

export function validatePassword(
  password: string,
  message = "Password is required"
): string | undefined {
  return password ? undefined : message;
}

export function validateNewPassword(password: string): string | undefined {
  if (!password) return "Password is required";
  if (password.length < 8) return "Password must be at least 8 characters";
  return undefined;
}

export function validatePasswordConfirmation(
  password: string,
  confirmPassword: string
): string | undefined {
  return password === confirmPassword ? undefined : "Passwords do not match";
}
