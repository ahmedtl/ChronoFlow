"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Project } from "@/types/project";

interface ProjectCreateFormProps {
  projects: Project[];
  initialParentId: number | null;
  onSubmit: (name: string, parentProjectId: number | null) => Promise<boolean>;
  onCancel: () => void;
}

function flattenTree(
  projects: Project[],
): { project: Project; depth: number }[] {
  const result: { project: Project; depth: number }[] = [];
  function addChildren(parentId: number | null, depth: number) {
    for (const project of projects) {
      if (project.parentProjectId === parentId) {
        result.push({ project, depth });
        addChildren(project.id, depth + 1);
      }
    }
  }
  addChildren(null, 0);
  return result;
}

export function ProjectCreateForm({
  projects,
  initialParentId,
  onSubmit,
  onCancel,
}: ProjectCreateFormProps) {
  const [name, setName] = React.useState("");
  const [parentId, setParentId] = React.useState(
    initialParentId === null ? "" : String(initialParentId),
  );
  const [isSaving, setIsSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setIsSaving(true);
    await onSubmit(trimmed, parentId === "" ? null : Number(parentId));
    setIsSaving(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
      className="space-y-2 border-b p-3"
    >
      <Input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Project name"
        aria-label="Project name"
        disabled={isSaving}
        className="h-8 text-sm"
      />
      <select
        value={parentId}
        onChange={(e) => setParentId(e.target.value)}
        aria-label="Parent project"
        disabled={isSaving}
        className="border-input h-8 w-full rounded-md border bg-transparent px-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] dark:bg-input/30"
      >
        <option value="">No parent (top-level)</option>
        {flattenTree(projects).map(({ project, depth }) => (
          <option key={project.id} value={project.id}>
            {`${"  ".repeat(depth)}${depth > 0 ? "↳ " : ""}${project.name}`}
          </option>
        ))}
      </select>
      <div className="flex gap-1.5">
        <Button
          type="submit"
          size="sm"
          disabled={isSaving}
          className="h-7 flex-1"
        >
          Add
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onCancel}
          className="h-7"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
