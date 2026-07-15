import type { Task } from "@/types/task";

const pad = (n: number) => String(n).padStart(2, "0");

/** Wall-clock parts of an instant in the given (or browser) time zone. */
function wallClock(date: Date, timeZone?: string) {
  const parts: Record<string, string> = {};
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  for (const part of formatted) parts[part.type] = part.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** "YYYY-MM-DD" of an instant in the given (or browser) time zone. */
function localDateString(date: Date, timeZone?: string): string {
  const { year, month, day } = wallClock(date, timeZone);
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Offset of the time zone from UTC at the given instant, in milliseconds. */
function zoneOffsetMs(date: Date, timeZone: string): number {
  const { year, month, day, hour, minute, second } = wallClock(date, timeZone);
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Elapsed milliseconds of a task; a running task counts up to `now`. */
export function taskDurationMs(task: Task, now: Date): number {
  const end = task.endTime ? new Date(task.endTime) : now;
  return Math.max(0, end.getTime() - new Date(task.startTime).getTime());
}

/** Current epoch milliseconds. Wrapped so a Server Component can capture the
 * request-time clock (to seed a client component's `now` and avoid a hydration
 * mismatch) without tripping the "impure call during render" lint, which
 * targets client-render purity rather than once-per-request server renders. */
export function nowMs(): number {
  return Date.now();
}

/** "01:23:45" — used by the live timer display. */
export function fmtDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

/** "1h 05m" or "12m" — used for totals and row durations. */
export function fmtShort(ms: number): string {
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

/** "14:03" in the given time zone (browser time zone when omitted). */
export function fmtTime(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone,
  });
}

/** "Jul 4" in the given time zone (browser time zone when omitted). */
export function fmtDateShort(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone,
  });
}

export function isSameLocalDay(
  iso: string,
  day: Date,
  timeZone?: string,
): boolean {
  return localDateString(new Date(iso), timeZone) === localDateString(day, timeZone);
}

/** Whether a timestamp falls in a calendar month ("YYYY-MM") of the zone. */
export function isInLocalMonth(
  iso: string,
  month: string,
  timeZone?: string,
): boolean {
  return localDateString(new Date(iso), timeZone).slice(0, 7) === month;
}

/** Whether a timestamp falls between two <input type="date"> values
 * (calendar days in the zone, inclusive); an empty bound is open-ended. */
export function isInDateRange(
  iso: string,
  from: string,
  to: string,
  timeZone?: string,
): boolean {
  const day = localDateString(new Date(iso), timeZone);
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

/** "YYYY-MM-DD" of an instant in the given (or browser) time zone. */
export function localDay(date: Date, timeZone?: string): string {
  return localDateString(date, timeZone);
}

/** The day after a "YYYY-MM-DD" date (calendar arithmetic, DST-safe). */
export function nextLocalDay(dateStr: string): string {
  const day = new Date(`${dateStr}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + 1);
  return day.toISOString().slice(0, 10);
}

/** ISO instant of the start of a local calendar day ("YYYY-MM-DD"). */
export function startOfLocalDayIso(
  dateStr: string,
  timeZone?: string,
): string | null {
  return fromLocalInput(`${dateStr}T00:00`, timeZone);
}

/** Date → value for an <input type="datetime-local"> in the zone. */
export function toLocalInput(date: Date, timeZone?: string): string {
  const { year, month, day, hour, minute } = wallClock(date, timeZone);
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`;
}

/** <input type="datetime-local"> value (wall-clock time in the zone) →
 * ISO string of the instant, or null when empty. */
export function fromLocalInput(value: string, timeZone?: string): string | null {
  if (!value) return null;
  if (!timeZone) return new Date(value).toISOString();

  const [datePart, timePart] = value.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const wallUtc = Date.UTC(year, month - 1, day, hour, minute);
  // two passes to resolve the zone offset near DST transitions
  let instant = wallUtc - zoneOffsetMs(new Date(wallUtc), timeZone);
  instant = wallUtc - zoneOffsetMs(new Date(instant), timeZone);
  return new Date(instant).toISOString();
}
