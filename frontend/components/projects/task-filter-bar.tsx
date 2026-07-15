"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface TaskFilterBarProps {
  from: string;
  to: string;
  onFromChange: (from: string) => void;
  onToChange: (to: string) => void;
}

export function TaskFilterBar({
  from,
  to,
  onFromChange,
  onToChange,
}: TaskFilterBarProps) {
  return (
    <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <Input
        type="date"
        aria-label="From date"
        value={from}
        onChange={(e) => onFromChange(e.target.value)}
        className="h-8 w-34 text-sm"
      />
      <span aria-hidden="true">–</span>
      <Input
        type="date"
        aria-label="To date"
        value={to}
        onChange={(e) => onToChange(e.target.value)}
        className="h-8 w-34 text-sm"
      />
      {(from || to) && (
        <Button
          variant="ghost"
          size="sm"
          aria-label="Clear date filter"
          onClick={() => {
            onFromChange("");
            onToChange("");
          }}
          className="h-8 w-8 p-0"
        >
          <X />
        </Button>
      )}
    </div>
  );
}
