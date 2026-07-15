"use client";

import { projectColor } from "@/lib/project-colors";
import type { Project } from "@/types/project";

interface ProjectBadgeProps {
  project: Project;
  onClick?: () => void;
}

const badgeClassName =
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs";

export function ProjectBadge({ project, onClick }: ProjectBadgeProps) {
  const color = projectColor(project.id);
  const style = { borderColor: `${color}60`, color };

  const content = (
    <>
      <span
        aria-hidden="true"
        className="size-1.5 rounded-full"
        style={{ background: color }}
      />
      {project.name}
    </>
  );

  if (!onClick) {
    return (
      <span className={badgeClassName} style={style}>
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Open ${project.name}`}
      className={`${badgeClassName} transition-opacity hover:opacity-80`}
      style={style}
    >
      {content}
    </button>
  );
}
