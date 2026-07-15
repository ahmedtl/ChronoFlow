"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { fmtShort } from "@/lib/time";
import type { DailyActivity } from "@/types/activity";

/** Cell colors from empty to very high, indexed by {@link activityIntensity}. */
const INTENSITY_CLASSES = [
  "bg-muted",
  "bg-primary/25",
  "bg-primary/50",
  "bg-primary/75",
  "bg-primary",
];

/**
 * Maps a day's tracked time to a fixed 5-level intensity so an empty day never
 * looks productive. The bands are, in minutes: 0-5, 5-10, 10-20, 20-30, 30+.
 */
export function activityIntensity(totalTimeMs: number): number {
  const minutes = totalTimeMs / 60_000;
  if (minutes < 5) return 0;
  if (minutes < 10) return 1;
  if (minutes < 20) return 2;
  if (minutes <= 30) return 3;
  return 4;
}

const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

interface ActivityHeatmapProps {
  activity: DailyActivity[];
  timeZone: string;
  /** Overridable so tests can pin the grid's end date. */
  now?: Date;
}

/**
 * UTC midnight of the current calendar day in the user's zone. All grid
 * arithmetic then happens on date-only UTC values, which is exact (no DST).
 */
function localToday(now: Date, timeZone: string): Date {
  const dateString = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return new Date(`${dateString}T00:00:00Z`);
}

function dateKey(day: Date): string {
  return day.toISOString().slice(0, 10);
}

/** The grid's weeks (Monday-first columns) covering the last 12 months. */
function buildWeeks(today: Date): Date[][] {
  const start = new Date(today);
  start.setUTCFullYear(start.getUTCFullYear() - 1);
  start.setUTCDate(start.getUTCDate() + 1);
  const firstCell = new Date(start);
  while (firstCell.getUTCDay() !== 1) {
    firstCell.setUTCDate(firstCell.getUTCDate() - 1);
  }

  const weeks: Date[][] = [];
  for (
    const day = new Date(firstCell);
    day.getTime() <= today.getTime();
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    if (day.getUTCDay() === 1) weeks.push([]);
    weeks[weeks.length - 1].push(new Date(day));
  }
  return weeks;
}

/** GitHub-style heatmap of the user's tracked time over the last 12 months. */
export function ActivityHeatmap({
  activity,
  timeZone,
  now = new Date(),
}: ActivityHeatmapProps) {
  const today = localToday(now, timeZone);
  const rangeStart = new Date(today);
  rangeStart.setUTCFullYear(rangeStart.getUTCFullYear() - 1);
  rangeStart.setUTCDate(rangeStart.getUTCDate() + 1);
  const weeks = buildWeeks(today);

  const byDate = new Map(activity.map((day) => [day.date, day]));

  function monthLabel(weekIndex: number): string {
    if (weekIndex === 0) return "";
    const month = weeks[weekIndex][0].getUTCMonth();
    if (month === weeks[weekIndex - 1][0].getUTCMonth()) return "";
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      timeZone: "UTC",
    }).format(weeks[weekIndex][0]);
  }

  function dayLabel(day: Date): string {
    return new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }).format(day);
  }

  return (
    <TooltipProvider>
      <div className="overflow-x-auto">
        <div className="flex w-max gap-[3px]">
          <div className="mr-1 flex flex-col gap-[3px] pt-[19px]">
            {WEEKDAY_LABELS.map((label, i) => (
              <span
                key={i}
                className="flex h-3 items-center text-[10px] leading-none text-muted-foreground"
              >
                {label}
              </span>
            ))}
          </div>
          {weeks.map((week, weekIndex) => (
            <div key={dateKey(week[0])} className="flex flex-col gap-[3px]">
              <span className="h-4 overflow-visible whitespace-nowrap text-[10px] text-muted-foreground">
                {monthLabel(weekIndex)}
              </span>
              {week.map((day) => {
                if (day.getTime() < rangeStart.getTime()) {
                  // Alignment filler before the 12-month range starts
                  return <span key={dateKey(day)} className="size-3" />;
                }
                const entry = byDate.get(dateKey(day));
                const totalTimeMs = entry?.totalTimeMs ?? 0;
                return (
                  <Tooltip key={dateKey(day)}>
                    <TooltipTrigger asChild>
                      <span
                        data-date={dateKey(day)}
                        aria-label={`${dayLabel(day)}: ${
                          entry
                            ? `${fmtShort(totalTimeMs)} tracked`
                            : "no time tracked"
                        }`}
                        className={`size-3 rounded-[2px] ${
                          INTENSITY_CLASSES[activityIntensity(totalTimeMs)]
                        }`}
                      />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="font-medium">{dayLabel(day)}</p>
                      <p>
                        {entry
                          ? `${fmtShort(totalTimeMs)} tracked`
                          : "No time tracked"}
                      </p>
                      {entry && (
                        <p>
                          {entry.taskCount === 1
                            ? "1 task"
                            : `${entry.taskCount} tasks`}
                        </p>
                      )}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
          <span className="mr-1">Less</span>
          {INTENSITY_CLASSES.map((intensityClass) => (
            <span
              key={intensityClass}
              className={`size-3 rounded-[2px] ${intensityClass}`}
            />
          ))}
          <span className="ml-1">More</span>
        </div>
      </div>
    </TooltipProvider>
  );
}
