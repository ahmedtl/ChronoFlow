"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateTimeZone } from "@/services/auth-service";
import { useAuthStore } from "@/store/auth-store";

export function TimeZoneSection() {
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const [query, setQuery] = React.useState("");
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const selected = user?.preferredTimeZone ?? detected;
  const zones = React.useMemo(() => Intl.supportedValuesOf("timeZone"), []);
  const matches = query
    ? zones
        .filter((zone) => zone.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 30)
    : [];

  async function handleSelect(zone: string) {
    setQuery("");
    setMessage(null);
    setError(null);
    setIsSaving(true);
    const result = await updateTimeZone({ preferredTimeZone: zone });
    setIsSaving(false);
    if (!result.ok) {
      setError(
        Object.values(result.errors)[0] ??
          "Something went wrong. Please try again."
      );
      return;
    }
    updateUser(result.data);
    setMessage("Time zone updated.");
  }

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-medium">Preferred time zone</h2>
        <p className="text-sm text-muted-foreground">
          Dates and times everywhere in the app are shown in this time zone.
        </p>
      </div>

      <p className="text-sm">
        Current:{" "}
        <span className="font-medium">{selected}</span>
        {!user?.preferredTimeZone && (
          <span className="text-muted-foreground"> (detected from your browser)</span>
        )}
      </p>

      <div className="space-y-2">
        <Label htmlFor="timezone-search">Change time zone</Label>
        <Input
          id="timezone-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search time zones, e.g. Europe/Berlin"
          autoComplete="off"
          disabled={isSaving}
        />
        {query && (
          <ul className="max-h-48 overflow-y-auto rounded-md border">
            {matches.map((zone) => (
              <li key={zone}>
                <button
                  type="button"
                  onClick={() => handleSelect(zone)}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                >
                  {zone}
                </button>
              </li>
            ))}
            {matches.length === 0 && (
              <li className="px-3 py-1.5 text-sm text-muted-foreground">
                No matching time zone.
              </li>
            )}
          </ul>
        )}
      </div>

      {message && (
        <p role="status" className="text-sm text-green-600 dark:text-green-400">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
