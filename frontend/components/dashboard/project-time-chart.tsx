"use client";

import { projectColor } from "@/lib/project-colors";
import { fmtShort } from "@/lib/time";
import type { ProjectTime } from "@/lib/dashboard-stats";

/** Slices beyond this fold into "Other" so the donut stays readable. */
const MAX_SLICES = 6;
const NEUTRAL_COLOR = "#9ca3af";

const RADIUS = 60;
const STROKE = 16;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Surface gap between adjacent slices, in stroke-dash units. */
const SLICE_GAP = 2;

interface ProjectTimeChartProps {
  entries: ProjectTime[];
}

function color(entry: ProjectTime): string {
  return entry.projectId === null ? NEUTRAL_COLOR : projectColor(entry.projectId);
}

/** Donut of the user's tracked time by project, using each project's
 * identity color; the legend carries name and value for every slice. */
export function ProjectTimeChart({ entries }: ProjectTimeChartProps) {
  const totalMs = entries.reduce((sum, entry) => sum + entry.trackedMs, 0);

  if (totalMs === 0) {
    return (
      <p className="flex h-40 items-center justify-center text-sm text-muted-foreground">
        No tracked time yet.
      </p>
    );
  }

  let slices = entries;
  if (entries.length > MAX_SLICES) {
    const rest = entries.slice(MAX_SLICES - 1);
    slices = [
      ...entries.slice(0, MAX_SLICES - 1),
      {
        projectId: null,
        name: "Other",
        trackedMs: rest.reduce((sum, entry) => sum + entry.trackedMs, 0),
      },
    ];
  }

  const size = (RADIUS + STROKE) * 2;
  // A gap only makes sense between two or more slices.
  const gap = slices.length > 1 ? SLICE_GAP : 0;
  const arcs: {
    slice: ProjectTime;
    dash: number;
    offset: number;
    length: number;
  }[] = [];
  for (const slice of slices) {
    const length = (slice.trackedMs / totalMs) * CIRCUMFERENCE;
    const previous = arcs[arcs.length - 1];
    arcs.push({
      slice,
      dash: Math.max(length - gap, 0.5),
      offset: previous ? previous.offset + previous.length : 0,
      length,
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      <div className="relative" role="img" aria-label="Tracked time by project">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {arcs.map(({ slice, dash, offset }) => (
              <circle
                key={slice.name}
                cx={size / 2}
                cy={size / 2}
                r={RADIUS}
                fill="none"
                stroke={color(slice)}
                strokeWidth={STROKE}
                strokeDasharray={`${dash} ${CIRCUMFERENCE - dash}`}
                strokeDashoffset={-offset}
              />
            ))}
          </g>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold">{fmtShort(totalMs)}</span>
          <span className="text-xs text-muted-foreground">total</span>
        </div>
      </div>
      <ul className="space-y-1.5">
        {slices.map((slice) => (
          <li key={slice.name} className="flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ background: color(slice) }}
            />
            <span className="max-w-40 truncate">{slice.name}</span>
            <span className="ml-auto pl-4 text-xs tabular-nums text-muted-foreground">
              {fmtShort(slice.trackedMs)} ·{" "}
              {Math.round((slice.trackedMs / totalMs) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
