import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ActivityHeatmap,
  activityIntensity,
} from "@/components/dashboard/activity-heatmap";
import type { DailyActivity } from "@/types/activity";

// Tuesday
const NOW = new Date("2026-07-07T12:00:00Z");

const activity: DailyActivity[] = [
  { date: "2026-07-06", totalTimeMs: 20520000, taskCount: 3 }, // 5h 42m, busiest
  { date: "2026-07-01", totalTimeMs: 3600000, taskCount: 1 },
];

function renderHeatmap(data: DailyActivity[] = activity) {
  return render(
    <ActivityHeatmap activity={data} timeZone="UTC" now={NOW} />
  );
}

function cell(container: HTMLElement, date: string): HTMLElement {
  const element = container.querySelector(`[data-date="${date}"]`);
  if (!element) throw new Error(`No cell for ${date}`);
  return element as HTMLElement;
}

beforeAll(() => {
  // jsdom does not implement these browser APIs used by Radix UI
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.scrollIntoView = jest.fn();
});

describe("ActivityHeatmap", () => {
  it("renders one cell per day of the last 12 months", () => {
    const { container } = renderHeatmap();

    // Jul 8 2025 through Jul 7 2026
    expect(container.querySelectorAll("[data-date]")).toHaveLength(365);
    expect(cell(container, "2025-07-08")).toBeInTheDocument();
    expect(cell(container, "2026-07-07")).toBeInTheDocument();
    expect(container.querySelector('[data-date="2025-07-07"]')).toBeNull();
  });

  it("colors each day by its tracked-time band", () => {
    const bands: DailyActivity[] = [
      { date: "2026-07-06", totalTimeMs: 3 * 60000, taskCount: 1 }, // 3m
      { date: "2026-07-05", totalTimeMs: 7 * 60000, taskCount: 1 }, // 7m
      { date: "2026-07-04", totalTimeMs: 15 * 60000, taskCount: 1 }, // 15m
      { date: "2026-07-03", totalTimeMs: 25 * 60000, taskCount: 1 }, // 25m
      { date: "2026-07-02", totalTimeMs: 40 * 60000, taskCount: 1 }, // 40m
    ];
    const { container } = renderHeatmap(bands);

    expect(cell(container, "2026-07-06").className).toContain("bg-muted");
    expect(cell(container, "2026-07-05").className.split(" ")).toContain(
      "bg-primary/25"
    );
    expect(cell(container, "2026-07-04").className.split(" ")).toContain(
      "bg-primary/50"
    );
    expect(cell(container, "2026-07-03").className.split(" ")).toContain(
      "bg-primary/75"
    );
    expect(cell(container, "2026-07-02").className.split(" ")).toContain(
      "bg-primary"
    );
  });

  it("renders empty days without intensity", () => {
    const { container } = renderHeatmap();

    expect(cell(container, "2026-07-05").className).toContain("bg-muted");
    expect(cell(container, "2026-07-05").getAttribute("aria-label")).toContain(
      "no time tracked"
    );
  });

  it("shows date, tracked time and task count in the tooltip", async () => {
    const user = userEvent.setup();
    const { container } = renderHeatmap();

    await user.hover(cell(container, "2026-07-06"));

    expect((await screen.findAllByText("5h 42m tracked")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("3 tasks").length).toBeGreaterThan(0);
  });

  it("shows an empty tooltip message for a day without activity", async () => {
    const user = userEvent.setup();
    const { container } = renderHeatmap();

    await user.hover(cell(container, "2026-07-05"));

    expect((await screen.findAllByText("No time tracked")).length).toBeGreaterThan(0);
  });

  it("renders all cells as empty when there is no activity at all", () => {
    const { container } = renderHeatmap([]);

    const cells = container.querySelectorAll("[data-date]");
    expect(cells).toHaveLength(365);
    for (const dayCell of cells) {
      expect(dayCell.className).toContain("bg-muted");
    }
  });
});

describe("activityIntensity", () => {
  const minutes = (m: number) => m * 60000;

  it("uses the lightest band for empty and near-empty days", () => {
    expect(activityIntensity(0)).toBe(0);
    expect(activityIntensity(minutes(4))).toBe(0);
  });

  it("maps tracked time to the 5-level scale", () => {
    expect(activityIntensity(minutes(5))).toBe(1);
    expect(activityIntensity(minutes(10))).toBe(2);
    expect(activityIntensity(minutes(20))).toBe(3);
    expect(activityIntensity(minutes(30))).toBe(3);
    expect(activityIntensity(minutes(31))).toBe(4);
  });
});
