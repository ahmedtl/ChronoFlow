"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordStrength } from "@/components/auth/password-strength";
import { PasswordMatch } from "@/components/auth/password-match";
import { changePassword } from "@/services/auth-service";
import {
  validateNewPassword,
  validatePassword,
  validatePasswordConfirmation,
} from "@/lib/validation";

export function ChangePasswordSection() {
  const [isLoading, setIsLoading] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [success, setSuccess] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const errorSummaryRef = React.useRef<HTMLDivElement>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors({});
    setSuccess(false);
    setIsLoading(true);

    const newErrors: Record<string, string> = {};

    const currentPasswordError = validatePassword(
      currentPassword,
      "Current password is required"
    );
    if (currentPasswordError) newErrors.currentPassword = currentPasswordError;
    const newPasswordError = validateNewPassword(newPassword);
    if (newPasswordError) newErrors.newPassword = newPasswordError;
    const confirmPasswordError = validatePasswordConfirmation(
      newPassword,
      confirmPassword
    );
    if (confirmPasswordError) newErrors.confirmPassword = confirmPasswordError;

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setIsLoading(false);
      setTimeout(() => {
        errorSummaryRef.current?.focus();
      }, 100);
      return;
    }

    const result = await changePassword({ currentPassword, newPassword });
    setIsLoading(false);

    if (!result.ok) {
      setErrors(result.errors);
      setTimeout(() => {
        errorSummaryRef.current?.focus();
      }, 100);
      return;
    }

    setSuccess(true);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-medium">Change password</h2>
        <p className="text-sm text-muted-foreground">
          Enter your current password to set a new one.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errors.form && (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            role="alert"
            className="text-sm text-destructive animate-in fade-in slide-in-from-top-1"
          >
            {errors.form}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="text-sm text-green-600 dark:text-green-400 animate-in fade-in slide-in-from-top-1"
          >
            Password updated successfully.
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="currentPassword">Current password</Label>
          <PasswordInput
            id="currentPassword"
            name="currentPassword"
            placeholder="Enter your current password"
            autoComplete="current-password"
            disabled={isLoading}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            aria-invalid={!!errors.currentPassword}
            aria-describedby={
              errors.currentPassword ? "currentPassword-error" : undefined
            }
          />
          {errors.currentPassword && (
            <p
              id="currentPassword-error"
              className="text-sm text-destructive animate-in fade-in slide-in-from-top-1"
            >
              {errors.currentPassword}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="newPassword">New password</Label>
          <PasswordInput
            id="newPassword"
            name="newPassword"
            placeholder="Create a new password"
            autoComplete="new-password"
            disabled={isLoading}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            aria-invalid={!!errors.newPassword}
            aria-describedby="password-strength newPassword-error"
          />
          <PasswordStrength password={newPassword} />
          {errors.newPassword && (
            <p
              id="newPassword-error"
              className="text-sm text-destructive animate-in fade-in slide-in-from-top-1"
            >
              {errors.newPassword}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            placeholder="Confirm your new password"
            autoComplete="new-password"
            disabled={isLoading}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            aria-invalid={!!errors.confirmPassword}
            aria-describedby="password-match confirmPassword-error"
          />
          <PasswordMatch
            password={newPassword}
            confirmPassword={confirmPassword}
          />
          {errors.confirmPassword && (
            <p
              id="confirmPassword-error"
              className="text-sm text-destructive animate-in fade-in slide-in-from-top-1"
            >
              {errors.confirmPassword}
            </p>
          )}
        </div>

        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Updating password..." : "Update password"}
        </Button>
      </form>
    </section>
  );
}
