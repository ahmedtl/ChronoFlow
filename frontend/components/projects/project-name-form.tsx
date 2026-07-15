"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ProjectNameFormProps {
  initialName?: string;
  placeholder: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<boolean>;
  onCancel: () => void;
}

export function ProjectNameForm({
  initialName = "",
  placeholder,
  submitLabel,
  onSubmit,
  onCancel,
}: ProjectNameFormProps) {
  const [name, setName] = React.useState(initialName);
  const [isSaving, setIsSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setIsSaving(true);
    await onSubmit(trimmed);
    setIsSaving(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
      className="flex items-center gap-1 py-1"
    >
      <Input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        disabled={isSaving}
        className="h-7 text-sm"
      />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        aria-label={submitLabel}
        disabled={isSaving}
        className="size-7 shrink-0"
      >
        <Check />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Cancel"
        onClick={onCancel}
        className="size-7 shrink-0"
      >
        <X />
      </Button>
    </form>
  );
}
