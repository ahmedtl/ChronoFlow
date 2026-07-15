export const PROJECT_COLORS = [
  "#6366f1", // indigo
  "#22c55e", // green
  "#f59e0b", // amber
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#a855f7", // purple
  "#ef4444", // red
  "#84cc16", // lime
  "#14b8a6", // teal
  "#f97316", // orange
  "#3b82f6", // blue
  "#e11d48", // rose
  "#10b981", // emerald
  "#8b5cf6", // violet
  "#d946ef", // fuchsia
  "#0ea5e9", // sky
  "#65a30d", // olive
  "#f43f5e", // crimson
  "#7c3aed", // deep purple
  "#0891b2", // dark cyan
  "#ca8a04", // dark yellow
  "#16a34a", // dark green
  "#dc2626", // dark red
  "#2563eb", // royal blue
];

/** Deterministic color per project, derived from its id. */
export function projectColor(id: number): string {
  return PROJECT_COLORS[id % PROJECT_COLORS.length];
}
