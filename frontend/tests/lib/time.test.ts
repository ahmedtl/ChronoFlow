import {
  fmtDuration,
  fmtShort,
  fmtTime,
  fromLocalInput,
  isInDateRange,
  isInLocalMonth,
  isSameLocalDay,
  taskDurationMs,
  toLocalInput,
} from "@/lib/time";
import type { Task } from "@/types/task";

function task(startTime: string, endTime: string | null): Task {
  return { id: 1, name: "Task", startTime, endTime, projectIds: [], userId: 1 };
}

describe("time helpers", () => {
  it("fmtDuration formats hours, minutes and seconds", () => {
    expect(fmtDuration(0)).toBe("00:00:00");
    expect(fmtDuration(61_000)).toBe("00:01:01");
    expect(fmtDuration(3_600_000 + 5 * 60_000 + 9_000)).toBe("01:05:09");
  });

  it("fmtShort formats compact durations", () => {
    expect(fmtShort(0)).toBe("0m");
    expect(fmtShort(12 * 60_000)).toBe("12m");
    expect(fmtShort(3_600_000 + 5 * 60_000)).toBe("1h 05m");
  });

  it("taskDurationMs uses endTime when the task is finished", () => {
    const finished = task("2026-07-04T09:00:00Z", "2026-07-04T10:00:00Z");
    expect(taskDurationMs(finished, new Date("2026-07-04T23:00:00Z"))).toBe(
      3_600_000
    );
  });

  it("taskDurationMs counts a running task up to now", () => {
    const running = task("2026-07-04T09:00:00Z", null);
    expect(taskDurationMs(running, new Date("2026-07-04T09:30:00Z"))).toBe(
      30 * 60_000
    );
  });

  it("isInDateRange treats bounds as inclusive local calendar days", () => {
    const iso = new Date(2026, 6, 4, 9, 0).toISOString();

    expect(isInDateRange(iso, "2026-07-04", "2026-07-04")).toBe(true);
    expect(isInDateRange(iso, "2026-07-01", "2026-07-31")).toBe(true);
    expect(isInDateRange(iso, "2026-07-05", "")).toBe(false);
    expect(isInDateRange(iso, "", "2026-07-03")).toBe(false);
  });

  it("isInDateRange leaves empty bounds open-ended", () => {
    const iso = new Date(2026, 6, 4, 9, 0).toISOString();

    expect(isInDateRange(iso, "", "")).toBe(true);
    expect(isInDateRange(iso, "2026-07-01", "")).toBe(true);
    expect(isInDateRange(iso, "", "2026-07-04")).toBe(true);
  });

  it("formats times in the given time zone", () => {
    expect(fmtTime("2026-07-04T09:00:00Z", "Asia/Tokyo")).toBe("18:00");
    expect(fmtTime("2026-07-04T09:00:00Z", "America/New_York")).toBe("05:00");
  });

  it("converts datetime-local values from and to a specific time zone", () => {
    // July: New York is UTC-4
    expect(
      toLocalInput(new Date("2026-07-04T09:00:00Z"), "America/New_York")
    ).toBe("2026-07-04T05:00");
    expect(fromLocalInput("2026-07-04T05:00", "America/New_York")).toBe(
      "2026-07-04T09:00:00.000Z"
    );
    // January: New York is UTC-5
    expect(fromLocalInput("2026-01-10T05:00", "America/New_York")).toBe(
      "2026-01-10T10:00:00.000Z"
    );
  });

  it("compares calendar days and months in the given time zone", () => {
    const iso = "2026-07-04T20:00:00Z"; // already July 5 in Tokyo
    const day = new Date("2026-07-04T10:00:00Z");

    expect(isSameLocalDay(iso, day, "UTC")).toBe(true);
    expect(isSameLocalDay(iso, day, "Asia/Tokyo")).toBe(false);
    expect(isInLocalMonth("2026-07-31T23:00:00Z", "2026-08", "Asia/Tokyo")).toBe(true);
    expect(isInDateRange(iso, "2026-07-05", "2026-07-05", "Asia/Tokyo")).toBe(true);
    expect(isInDateRange(iso, "2026-07-05", "2026-07-05", "UTC")).toBe(false);
  });

  it("round-trips datetime-local input values", () => {
    const date = new Date(2026, 6, 4, 14, 30);
    const local = toLocalInput(date);
    expect(local).toBe("2026-07-04T14:30");
    expect(fromLocalInput(local)).toBe(date.toISOString());
    expect(fromLocalInput("")).toBeNull();
  });
});
