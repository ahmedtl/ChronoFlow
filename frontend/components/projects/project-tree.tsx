"use client";

import * as React from "react";
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { isProjectOwner } from "@/lib/permissions";
import { projectColor } from "@/lib/project-colors";
import { ProjectCreateForm } from "@/components/projects/project-create-form";
import { ProjectNameForm } from "@/components/projects/project-name-form";
import { useAuthStore } from "@/store/auth-store";
import type { Project } from "@/types/project";

interface ProjectTreeProps {
  projects: Project[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onCreate: (name: string, parentProjectId: number | null) => Promise<boolean>;
  onRename: (project: Project, name: string) => Promise<boolean>;
  onDelete: (project: Project) => void;
}

export function ProjectTree({
  projects,
  selectedId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: ProjectTreeProps) {
  const [expandedIds, setExpandedIds] = React.useState<Set<number>>(
    () =>
      new Set(
        projects.filter((p) => p.parentProjectId === null).map((p) => p.id)
      )
  );
  const [creating, setCreating] = React.useState<{
    parentId: number | null;
  } | null>(null);
  const [renamingId, setRenamingId] = React.useState<number | null>(null);
  const currentUser = useAuthStore((state) => state.user);

  // A shared project whose parent is not visible to the user acts as a root.
  const roots = projects.filter(
    (p) =>
      p.parentProjectId === null ||
      !projects.some((q) => q.id === p.parentProjectId),
  );

  function toggleExpand(id: number) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleCreate(name: string, parentProjectId: number | null) {
    const ok = await onCreate(name, parentProjectId);
    if (ok) {
      if (parentProjectId !== null) {
        setExpandedIds((prev) => new Set(prev).add(parentProjectId));
      }
      setCreating(null);
    }
    return ok;
  }

  async function handleRename(project: Project, name: string) {
    const ok = await onRename(project, name);
    if (ok) setRenamingId(null);
    return ok;
  }

  function renderNode(project: Project, depth: number): React.ReactNode {
    const children = projects.filter(
      (p) => p.parentProjectId === project.id
    );
    const hasChildren = children.length > 0;
    const isExpanded = expandedIds.has(project.id);
    const isSelected = selectedId === project.id;
    const isOwner = isProjectOwner(project, currentUser?.id);
    const isShared = project.members.length > 1;

    return (
      <li key={project.id}>
        {renamingId === project.id ? (
          <div className="pr-1" style={{ paddingLeft: `${4 + depth * 16}px` }}>
            <ProjectNameForm
              initialName={project.name}
              placeholder="Project name"
              submitLabel="Save"
              onSubmit={(name) => handleRename(project, name)}
              onCancel={() => setRenamingId(null)}
            />
          </div>
        ) : (
          <div
            className={cn(
              "group flex items-center gap-0.5 rounded-md pr-1",
              isSelected ? "bg-accent" : "hover:bg-accent/50"
            )}
            style={{ paddingLeft: `${4 + depth * 16}px` }}
          >
            {hasChildren ? (
              <Button
                variant="ghost"
                size="icon"
                aria-label={
                  isExpanded
                    ? `Collapse ${project.name}`
                    : `Expand ${project.name}`
                }
                onClick={() => toggleExpand(project.id)}
                className="size-6 shrink-0 text-muted-foreground"
              >
                {isExpanded ? <ChevronDown /> : <ChevronRight />}
              </Button>
            ) : (
              <span className="size-6 shrink-0" />
            )}
            <button
              type="button"
              onClick={() => onSelect(project.id)}
              className={cn(
                "flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left text-sm",
                isSelected && "font-medium"
              )}
            >
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: projectColor(project.id) }}
              />
              <span className="truncate">{project.name}</span>
            </button>
            {isShared && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="flex size-6 shrink-0 items-center justify-center text-muted-foreground">
                    <Users className="size-3.5" />
                    <span className="sr-only">Shared project</span>
                  </span>
                </TooltipTrigger>
                <TooltipContent>Shared project</TooltipContent>
              </Tooltip>
            )}
            {isOwner && (
              <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Add subproject to ${project.name}`}
                  onClick={() => {
                    setCreating({ parentId: project.id });
                    setRenamingId(null);
                  }}
                  className="size-6 text-muted-foreground"
                >
                  <Plus />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Rename ${project.name}`}
                  onClick={() => {
                    setRenamingId(project.id);
                    setCreating(null);
                  }}
                  className="size-6 text-muted-foreground"
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${project.name}`}
                  onClick={() => onDelete(project)}
                  className="size-6 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 />
                </Button>
              </div>
            )}
          </div>
        )}
        {hasChildren && isExpanded && (
          <ul>{children.map((child) => renderNode(child, depth + 1))}</ul>
        )}
      </li>
    );
  }

  return (
    <TooltipProvider>
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <h2 className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
          Projects
        </h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label="New project"
          onClick={() => {
            setCreating({ parentId: null });
            setRenamingId(null);
          }}
          className="size-6 text-muted-foreground"
        >
          <Plus />
        </Button>
      </div>
      {creating && (
        <ProjectCreateForm
          projects={projects.filter((p) =>
            isProjectOwner(p, currentUser?.id),
          )}
          initialParentId={creating.parentId}
          onSubmit={handleCreate}
          onCancel={() => setCreating(null)}
        />
      )}
      <nav aria-label="Projects" className="flex-1 overflow-y-auto p-1">
        {roots.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            No projects yet.
            <br />
            Click + to create one.
          </p>
        ) : (
          <ul>{roots.map((root) => renderNode(root, 0))}</ul>
        )}
      </nav>
    </div>
    </TooltipProvider>
  );
}
