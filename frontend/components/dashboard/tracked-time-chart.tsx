"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { fmtDateShort, fmtShort } from "@/lib/time";
import type { DayTime } from "@/lib/dashboard-stats";

interface TrackedTimeChartProps {
  days: DayTime[];
  timeZone: string;
}

/** Column chart of the user's tracked time over the last 7 days. A single
 * series, so the card title carries the identity and no legend is needed. */
export function TrackedTimeChart({ days, timeZone }: TrackedTimeChartProps) {
  const maxMs = Math.max(...days.map((day) => day.trackedMs));

  if (maxMs === 0) {
    return (
      <p className="flex h-40 items-center justify-center text-sm text-muted-foreground">
        No time tracked in the last 7 days.
      </p>
    );
  }

  return (
    <TooltipProvider>
      <div className="flex h-32 items-end gap-2 border-b">
        {days.map((day) => (
          <Tooltip key={day.date.toISOString()}>
            <TooltipTrigger asChild>
              <div
                aria-label={`${fmtDateShort(day.date.toISOString(), timeZone)}: ${
                  day.trackedMs > 0 ? fmtShort(day.trackedMs) : "no time tracked"
                }`}
                className="flex h-full flex-1 items-end justify-center"
              >
                <div
                  className="w-6 rounded-t bg-primary"
                  style={{ height: `${(day.trackedMs / maxMs) * 100}%` }}
                />
              </div>
            </TooltipTrigger>
            <TooltipContent>
              {fmtDateShort(day.date.toISOString(), timeZone)} —{" "}
              {day.trackedMs > 0 ? fmtShort(day.trackedMs) : "0m"}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <div className="mt-1.5 flex gap-2">
        {days.map((day) => (
          <span
            key={day.date.toISOString()}
            className="flex-1 text-center text-xs text-muted-foreground"
          >
            {new Intl.DateTimeFormat(undefined, {
              weekday: "short",
              timeZone,
            }).format(day.date)}
          </span>
        ))}
      </div>
    </TooltipProvider>
  );
}
