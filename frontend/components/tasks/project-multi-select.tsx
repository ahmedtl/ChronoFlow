"use client";

import { ChevronDown, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { projectColor } from "@/lib/project-colors";
import { ProjectBadge } from "@/components/projects/project-badge";
import type { Project } from "@/types/project";

interface ProjectMultiSelectProps {
  projects: Project[];
  selected: number[];
  onChange: (projectIds: number[]) => void;
  disabled?: boolean;
}

export function ProjectMultiSelect({
  projects,
  selected,
  onChange,
  disabled,
}: ProjectMultiSelectProps) {
  const selectedProjects = projects.filter((p) => selected.includes(p.id));

  function toggle(id: number) {
    onChange(
      selected.includes(id)
        ? selected.filter((selectedId) => selectedId !== id)
        : [...selected, id],
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            className="h-7 text-xs text-muted-foreground"
          >
            <FolderKanban />
            Projects
            {selected.length > 0 && ` (${selected.length})`}
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="min-w-52"
          onKeyDown={(e) => e.stopPropagation()}
        >
          <DropdownMenuLabel>Assign projects</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {projects.length === 0 && (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">
              No projects yet.
            </p>
          )}
          {projects.map((project) => (
            <DropdownMenuCheckboxItem
              key={project.id}
              checked={selected.includes(project.id)}
              onCheckedChange={() => toggle(project.id)}
              onSelect={(e) => e.preventDefault()}
            >
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full"
                style={{ background: projectColor(project.id) }}
              />
              {project.name}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {selectedProjects.map((project) => (
        <ProjectBadge key={project.id} project={project} />
      ))}
    </div>
  );
}
