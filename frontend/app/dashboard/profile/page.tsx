"use client";

import * as React from "react";
import { Clock, KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { ChangePasswordSection } from "@/components/profile/change-password-section";
import { TimeZoneSection } from "@/components/profile/time-zone-section";

const SECTIONS = [
  { id: "password", label: "Change Password", icon: KeyRound },
  { id: "timezone", label: "Preferred Time Zone", icon: Clock },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

export default function ProfilePage() {
  const [active, setActive] = React.useState<SectionId>("password");

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <div className="mb-8 space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          Profile
        </h1>
        <p className="text-muted-foreground">Manage your account settings.</p>
      </div>

      <div className="flex flex-col gap-8 sm:flex-row">
        <nav
          aria-label="Profile sections"
          className="flex gap-1 sm:w-56 sm:shrink-0 sm:flex-col"
        >
          {SECTIONS.map((section) => {
            const Icon = section.icon;
            const isActive = active === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setActive(section.id)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" />
                {section.label}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1">
          {active === "password" ? (
            <ChangePasswordSection />
          ) : (
            <TimeZoneSection />
          )}
        </div>
      </div>
    </div>
  );
}
