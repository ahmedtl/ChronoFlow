"use client";

import * as React from "react";
import { Download, ListFilter, MessageSquare, UserPlus } from "lucide-react";
import { projectColor } from "@/lib/project-colors";
import { isProjectOwner } from "@/lib/permissions";
import { fmtShort, nextLocalDay, startOfLocalDayIso } from "@/lib/time";
import { Avatar, memberAvatarUser } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { ChatModal } from "@/components/projects/chat-modal";
import { ExportModal } from "@/components/projects/export-modal";
import { MemberTimeBreakdown } from "@/components/projects/member-time-breakdown";
import { ProjectBadge } from "@/components/projects/project-badge";
import { ShareProjectModal } from "@/components/projects/share-project-modal";
import { TaskFilterBar } from "@/components/projects/task-filter-bar";
import { TaskList } from "@/components/tasks/task-list";
import { getTaskPage } from "@/services/task-service";
import { useUserEvents } from "@/hooks/use-user-events";
import { useTimeZone } from "@/hooks/use-time-zone";
import { useAuthStore } from "@/store/auth-store";
import type { Project } from "@/types/project";
import type { PagedTasks, Task, TaskRequest } from "@/types/task";

interface ProjectDetailsProps {
  project: Project;
  projects: Project[];
  onSelect: (id: number) => void;
  onShared: () => void;
  onTaskUpdate: (task: Task, request: TaskRequest) => Promise<boolean>;
  onTaskDelete: (task: Task) => Promise<boolean>;
}

const EMPTY_PAGE: PagedTasks = {
  content: [],
  page: 0,
  size: 10,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
  totalTrackedTimeMs: 0,
  memberTotals: [],
};

export function ProjectDetails({
  project,
  projects,
  onSelect,
  onShared,
  onTaskUpdate,
  onTaskDelete,
}: ProjectDetailsProps) {
  const currentUser = useAuthStore((state) => state.user);
  const timeZone = useTimeZone();
  const isOwner = isProjectOwner(project, currentUser?.id);
  const [isSharing, setIsSharing] = React.useState(false);
  const [isExporting, setIsExporting] = React.useState(false);
  const [isChatting, setIsChatting] = React.useState(false);
  const color = projectColor(project.id);
  const parent = projects.find((p) => p.id === project.parentProjectId);
  const children = projects.filter((p) => p.parentProjectId === project.id);
  const isShared = project.members.length > 1;

  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [filterUserId, setFilterUserId] = React.useState<number | null>(null);
  const [page, setPage] = React.useState(0);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [data, setData] = React.useState<PagedTasks>(EMPTY_PAGE);
  const [now, setNow] = React.useState(() => new Date());
  const [exportTasks, setExportTasks] = React.useState<Task[]>([]);

  const fromIso = fromDate ? startOfLocalDayIso(fromDate, timeZone) : null;
  const toIso = toDate
    ? startOfLocalDayIso(nextLocalDay(toDate), timeZone)
    : null;

  function reload() {
    setReloadKey((key) => key + 1);
  }

  React.useEffect(() => {
    let active = true;
    getTaskPage({
      projectId: project.id,
      from: fromIso ?? undefined,
      to: toIso ?? undefined,
      userId: filterUserId ?? undefined,
      page,
    }).then((result) => {
      if (!active || !result.ok) return;
      // A delete may empty the last page; step back so it is never stranded.
      if (result.data.content.length === 0 && page > 0) {
        setPage((current) => Math.max(0, current - 1));
        return;
      }
      setData(result.data);
    });
    return () => {
      active = false;
    };
  }, [project.id, fromIso, toIso, filterUserId, page, reloadKey]);

  // Another member changed tasks: refetch the current page instantly.
  useUserEvents(reload);

  // Export needs every task in the subtree, not just the current page.
  React.useEffect(() => {
    if (!isExporting) return;
    getTaskPage({ projectId: project.id, page: 0, size: 100000 }).then(
      (result) => {
        if (result.ok) setExportTasks(result.data.content);
      },
    );
  }, [isExporting, project.id]);

  const hasRunningTask = data.content.some((task) => task.endTime === null);
  React.useEffect(() => {
    if (!hasRunningTask) return;
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, [hasRunningTask]);

  function changeFilter(apply: () => void) {
    apply();
    setPage(0);
  }

  async function handleUpdate(
    task: Task,
    request: TaskRequest,
  ): Promise<boolean> {
    const ok = await onTaskUpdate(task, request);
    if (ok) reload();
    return ok;
  }

  async function handleDelete(task: Task) {
    const ok = await onTaskDelete(task);
    if (ok) reload();
  }

  return (
    <div className="space-y-8 p-6">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-full"
              style={{ background: color }}
            />
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              {project.name}
            </h1>
            {parent && (
              <span className="shrink-0 text-sm text-muted-foreground">
                ← {parent.name}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 pl-5.5">
            {project.members.map((member) => (
              <Avatar
                key={member.userId}
                user={memberAvatarUser(member)}
                size="sm"
              />
            ))}
          </div>
          {children.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pl-5.5">
              {children.map((child) => (
                <ProjectBadge
                  key={child.id}
                  project={child}
                  onClick={() => onSelect(child.id)}
                />
              ))}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <div className="flex gap-1.5">
            {isOwner && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsSharing(true)}
                className="h-7 text-xs"
              >
                <UserPlus /> Share
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsExporting(true)}
              className="h-7 text-xs"
            >
              <Download /> Export
            </Button>
            {isShared && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsChatting(true)}
                className="h-7 text-xs"
              >
                <MessageSquare /> Chat
              </Button>
            )}
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold tabular-nums" style={{ color }}>
              {fmtShort(data.totalTrackedTimeMs)}
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {`${data.totalElements} ${data.totalElements === 1 ? "task" : "tasks"}`}
            </p>
          </div>
        </div>
      </div>

      <ShareProjectModal
        project={project}
        open={isSharing}
        onOpenChange={setIsSharing}
        onShared={onShared}
      />

      <ExportModal
        project={project}
        projects={projects}
        tasks={exportTasks}
        open={isExporting}
        onOpenChange={setIsExporting}
      />

      <ChatModal
        project={project}
        open={isChatting}
        onOpenChange={setIsChatting}
      />

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Tasks</h2>
        <div className="flex flex-wrap items-center gap-3 border-y py-2.5">
          <ListFilter
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <TaskFilterBar
            from={fromDate}
            to={toDate}
            onFromChange={(value) => changeFilter(() => setFromDate(value))}
            onToChange={(value) => changeFilter(() => setToDate(value))}
          />
          {isShared && (
            <div className="ml-auto">
              <MemberTimeBreakdown
                members={project.members}
                memberTotals={data.memberTotals}
                selectedUserId={filterUserId}
                onUserChange={(userId) =>
                  changeFilter(() => setFilterUserId(userId))
                }
              />
            </div>
          )}
        </div>
        <TaskList
          tasks={data.content}
          projects={projects}
          now={now}
          showDate
          showUser
          emptyMessage="No tasks yet."
          onUpdate={handleUpdate}
          onDelete={handleDelete}
        />
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
