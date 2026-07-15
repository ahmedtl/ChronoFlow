"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordStrength } from "@/components/auth/password-strength";
import { PasswordMatch } from "@/components/auth/password-match";
import { registerUser } from "@/services/auth-service";
import {
  validateEmail,
  validateNewPassword,
  validatePasswordConfirmation,
  validateRequired,
} from "@/lib/validation";

export default function SignUpPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const errorSummaryRef = React.useRef<HTMLDivElement>(null);
  const firstErrorRef = React.useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors({});
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const firstName = formData.get("firstName") as string;
    const lastName = formData.get("lastName") as string;
    const email = formData.get("email") as string;

    const newErrors: Record<string, string> = {};

    const firstNameError = validateRequired(firstName, "First name is required");
    if (firstNameError) newErrors.firstName = firstNameError;
    const lastNameError = validateRequired(lastName, "Last name is required");
    if (lastNameError) newErrors.lastName = lastNameError;
    const emailError = validateEmail(email);
    if (emailError) newErrors.email = emailError;
    const passwordError = validateNewPassword(password);
    if (passwordError) newErrors.password = passwordError;
    const confirmPasswordError = validatePasswordConfirmation(
      password,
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

    const result = await registerUser({ firstName, lastName, email, password });
    setIsLoading(false);

    if (!result.ok) {
      setErrors(result.errors);
      setTimeout(() => {
        errorSummaryRef.current?.focus();
      }, 100);
      return;
    }

    router.push("/auth/thank-you");
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Create an account
        </h1>
        <p className="text-muted-foreground">
          Enter your details below to create your account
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="firstName">First name</Label>
            <Input
              ref={errors.firstName ? firstErrorRef : undefined}
              id="firstName"
              name="firstName"
              placeholder="John"
              autoComplete="given-name"
              className="h-12 bg-input border-border transition-all duration-200 focus:scale-[1.01]"
              disabled={isLoading}
              aria-invalid={!!errors.firstName}
              aria-describedby={
                errors.firstName ? "firstName-error" : undefined
              }
            />
            {errors.firstName && (
              <p
                id="firstName-error"
                className="text-sm text-destructive animate-in fade-in slide-in-from-top-1"
              >
                {errors.firstName}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">Last name</Label>
            <Input
              id="lastName"
              name="lastName"
              placeholder="Doe"
              autoComplete="family-name"
              className="h-12 bg-input border-border transition-all duration-200 focus:scale-[1.01]"
              disabled={isLoading}
              aria-invalid={!!errors.lastName}
              aria-describedby={errors.lastName ? "lastName-error" : undefined}
            />
            {errors.lastName && (
              <p
                id="lastName-error"
                className="text-sm text-destructive animate-in fade-in slide-in-from-top-1"
              >
                {errors.lastName}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="john@example.com"
            autoComplete="email"
            className="h-12 bg-input border-border transition-all duration-200 focus:scale-[1.01]"
            disabled={isLoading}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
          />
          {errors.email && (
            <p
              id="email-error"
              className="text-sm text-destructive animate-in fade-in slide-in-from-top-1"
            >
              {errors.email}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            name="password"
            placeholder="Create a password"
            autoComplete="new-password"
            disabled={isLoading}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!errors.password}
            aria-describedby="password-strength password-error"
          />
          <PasswordStrength password={password} />
          {errors.password && (
            <p
              id="password-error"
              className="text-sm text-destructive animate-in fade-in slide-in-from-top-1"
            >
              {errors.password}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            placeholder="Confirm your password"
            autoComplete="new-password"
            disabled={isLoading}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            aria-invalid={!!errors.confirmPassword}
            aria-describedby="password-match confirmPassword-error"
          />
          <PasswordMatch
            password={password}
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

        <Button
          type="submit"
          className="w-full h-12 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
          disabled={isLoading}
        >
          {isLoading ? "Creating account..." : "Create account"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/auth/login"
          className="text-foreground underline underline-offset-4 hover:text-primary"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
