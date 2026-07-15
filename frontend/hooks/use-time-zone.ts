"use client";

import { useAuthStore } from "@/store/auth-store";

/** The authenticated user's preferred IANA time zone, falling back to the
 * browser's detected time zone when no preference is saved. */
export function useTimeZone(): string {
  const preferred = useAuthStore((state) => state.user?.preferredTimeZone);
  return preferred ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}
