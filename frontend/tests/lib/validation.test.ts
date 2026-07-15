import {
  validateEmail,
  validateNewPassword,
  validatePassword,
  validatePasswordConfirmation,
  validateRequired,
} from "@/lib/validation";

describe("validateRequired", () => {
  it("returns the message when the value is blank", () => {
    expect(validateRequired("  ", "First name is required")).toBe(
      "First name is required"
    );
  });

  it("returns undefined when the value is present", () => {
    expect(validateRequired("John", "First name is required")).toBeUndefined();
  });
});

describe("validateEmail", () => {
  it("requires an email", () => {
    expect(validateEmail("")).toBe("Email is required");
  });

  it("rejects an invalid email", () => {
    expect(validateEmail("not-an-email")).toBe("Invalid email address");
  });

  it("accepts a valid email", () => {
    expect(validateEmail("john@example.com")).toBeUndefined();
  });
});

describe("validatePassword", () => {
  it("requires a password", () => {
    expect(validatePassword("")).toBe("Password is required");
  });

  it("supports a custom message", () => {
    expect(validatePassword("", "Current password is required")).toBe(
      "Current password is required"
    );
  });

  it("accepts any non-empty password", () => {
    expect(validatePassword("short")).toBeUndefined();
  });
});

describe("validateNewPassword", () => {
  it("requires a password", () => {
    expect(validateNewPassword("")).toBe("Password is required");
  });

  it("rejects passwords shorter than 8 characters", () => {
    expect(validateNewPassword("short")).toBe(
      "Password must be at least 8 characters"
    );
  });

  it("accepts a password of 8+ characters", () => {
    expect(validateNewPassword("longEnough1")).toBeUndefined();
  });
});

describe("validatePasswordConfirmation", () => {
  it("rejects mismatched passwords", () => {
    expect(validatePasswordConfirmation("password1", "password2")).toBe(
      "Passwords do not match"
    );
  });

  it("accepts matching passwords", () => {
    expect(validatePasswordConfirmation("password1", "password1")).toBeUndefined();
  });
});
