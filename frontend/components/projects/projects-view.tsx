"use client";

import * as React from "react";
import { ProjectDetails } from "@/components/projects/project-details";
import { ProjectTree } from "@/components/projects/project-tree";
import {
  createProject,
  deleteProject,
  getProjects,
  updateProject,
} from "@/services/project-service";
import { deleteTask, updateTask } from "@/services/task-service";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useUserEvents } from "@/hooks/use-user-events";
import type { Project } from "@/types/project";
import type { Task, TaskRequest } from "@/types/task";

interface ProjectsViewProps {
  initialProjects: Project[];
}

function firstError(errors: Record<string, string>): string {
  return Object.values(errors)[0] ?? "Something went wrong. Please try again.";
}

export function ProjectsView({ initialProjects }: ProjectsViewProps) {
  const [projects, setProjects] = React.useState(initialProjects);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const confirm = useConfirm();

  // Another user shared/deleted a project: re-fetch so the page updates
  // instantly. Failures are ignored silently instead of flashing an error
  // banner while the user is not doing anything. ProjectDetails refetches
  // its own tasks on task changes.
  useUserEvents(() => {
    getProjects().then((result) => {
      if (result.ok) setProjects(result.data);
    });
  });

  async function refresh(): Promise<Project[]> {
    const result = await getProjects();
    if (!result.ok) {
      setError(firstError(result.errors));
      return projects;
    }
    setProjects(result.data);
    return result.data;
  }

  async function handleCreate(
    name: string,
    parentProjectId: number | null,
  ): Promise<boolean> {
    setError(null);
    const result = await createProject({ name, parentProjectId });
    if (!result.ok) {
      setError(firstError(result.errors));
      return false;
    }
    await refresh();
    setSelectedId(result.data.id);
    return true;
  }

  async function handleRename(
    project: Project,
    name: string,
  ): Promise<boolean> {
    setError(null);
    const result = await updateProject(project.id, {
      name,
      parentProjectId: project.parentProjectId,
    });
    if (!result.ok) {
      setError(firstError(result.errors));
      return false;
    }
    await refresh();
    return true;
  }

  async function handleDelete(project: Project) {
    const sharedWarning =
      project.members.length > 1
        ? " This project is shared: its chat and related notifications will also be deleted, and it will be removed for all members."
        : "";
    const confirmed = await confirm({
      title: `Delete "${project.name}"?`,
      description: `This deletes the project and all its subprojects.${sharedWarning}`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return;
    setError(null);
    const result = await deleteProject(project.id);
    if (!result.ok) {
      setError(firstError(result.errors));
      return;
    }
    const remaining = await refresh();
    if (selectedId !== null && !remaining.some((p) => p.id === selectedId)) {
      setSelectedId(null);
    }
  }

  async function handleTaskUpdate(
    task: Task,
    request: TaskRequest,
  ): Promise<boolean> {
    setError(null);
    const result = await updateTask(task.id, request);
    if (!result.ok) {
      setError(firstError(result.errors));
      return false;
    }
    return true;
  }

  async function handleTaskDelete(task: Task): Promise<boolean> {
    const confirmed = await confirm({
      title: `Delete "${task.name}"?`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!confirmed) return false;
    setError(null);
    const result = await deleteTask(task.id);
    if (!result.ok) {
      setError(firstError(result.errors));
      return false;
    }
    return true;
  }

  const selected = projects.find((p) => p.id === selectedId) ?? null;

  return (
    <div className="flex h-[calc(100svh-3rem)] overflow-hidden">
      <aside className="flex w-64 shrink-0 flex-col border-r">
        {error && (
          <p
            role="alert"
            className="border-b px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <ProjectTree
          projects={projects}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onCreate={handleCreate}
          onRename={handleRename}
          onDelete={handleDelete}
        />
      </aside>
      <section className="min-w-0 flex-1 overflow-y-auto">
        {selected ? (
          <ProjectDetails
            key={selected.id}
            project={selected}
            projects={projects}
            onSelect={setSelectedId}
            onShared={() => {
              refresh();
            }}
            onTaskUpdate={handleTaskUpdate}
            onTaskDelete={handleTaskDelete}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Select a project from the sidebar.
          </div>
        )}
      </section>
    </div>
  );
}
