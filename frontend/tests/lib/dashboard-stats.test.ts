import { computeDashboardStats } from "@/lib/dashboard-stats";
import type { Project, ProjectMember } from "@/types/project";
import type { Task } from "@/types/task";

const owner: ProjectMember = {
  userId: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  role: "OWNER",
};

const member: ProjectMember = {
  userId: 2,
  firstName: "Jane",
  lastName: "Roe",
  email: "jane@example.com",
  role: "MEMBER",
};

function project(id: number, name: string, members: ProjectMember[] = [owner]): Project {
  return { id, name, parentProjectId: null, members };
}

let nextId = 1;

function task(
  startTime: string,
  hours: number | null,
  projectIds: number[] = [],
): Task {
  const start = new Date(startTime);
  return {
    id: nextId++,
    name: `Task ${nextId}`,
    startTime,
    endTime:
      hours === null
        ? null
        : new Date(start.getTime() + hours * 3600000).toISOString(),
    projectIds,
    userId: 1,
  };
}

// Tuesday
const NOW = new Date("2026-07-07T12:00:00Z");
const HOUR = 3600000;

describe("computeDashboardStats", () => {
  beforeEach(() => {
    nextId = 1;
  });

  const projects = [
    project(1, "University"),
    project(2, "Team", [owner, member]),
    project(3, "Empty"),
  ];

  function tasks(): Task[] {
    return [
      task("2026-07-07T08:00:00Z", 1, [1]), // today
      task("2026-07-07T11:00:00Z", null, [1]), // running, 1h so far
      task("2026-07-06T09:00:00Z", 2, [1, 2]), // Monday, same week
      task("2026-07-01T09:00:00Z", 0.5, [2]), // this month, last week
      task("2026-06-15T09:00:00Z", 3), // last month, no project
    ];
  }

  it("computes lifetime, today, week and month totals from the user's tasks", () => {
    const stats = computeDashboardStats(tasks(), projects, "UTC", NOW);

    expect(stats.totalMs).toBe(7.5 * HOUR); // all tasks, lifetime
    expect(stats.todayMs).toBe(2 * HOUR); // 1h finished + 1h running
    expect(stats.weekMs).toBe(4 * HOUR); // today + Monday
    expect(stats.monthMs).toBe(4.5 * HOUR);
  });

  it("counts projects, shared projects and tasks", () => {
    const stats = computeDashboardStats(tasks(), projects, "UTC", NOW);

    expect(stats.totalProjects).toBe(3);
    expect(stats.sharedProjects).toBe(1);
    expect(stats.totalTasks).toBe(5);
  });

  it("finds the most active project and the time distribution", () => {
    const stats = computeDashboardStats(tasks(), projects, "UTC", NOW);

    expect(stats.mostActiveProject).toEqual({
      projectId: 1,
      name: "University",
      trackedMs: 4 * HOUR,
    });
    expect(stats.timeByProject).toEqual([
      { projectId: 1, name: "University", trackedMs: 4 * HOUR },
      { projectId: null, name: "No project", trackedMs: 3 * HOUR },
      { projectId: 2, name: "Team", trackedMs: 2.5 * HOUR },
    ]);
  });

  it("builds the last-7-days series oldest first", () => {
    const stats = computeDashboardStats(tasks(), projects, "UTC", NOW);

    expect(stats.last7Days).toHaveLength(7);
    expect(stats.last7Days[0].trackedMs).toBe(0.5 * HOUR); // Jul 1
    expect(stats.last7Days[5].trackedMs).toBe(2 * HOUR); // Monday
    expect(stats.last7Days[6].trackedMs).toBe(2 * HOUR); // today
  });

  it("limits recent tasks to the latest 10, newest first", () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      task(`2026-07-${String(i + 1).padStart(2, "0")}T09:00:00Z`, 1),
    );

    const stats = computeDashboardStats(many, [], "UTC", NOW);

    expect(stats.recentTasks).toHaveLength(10);
    expect(stats.recentTasks[0].startTime).toBe("2026-07-12T09:00:00Z");
    expect(stats.recentTasks[9].startTime).toBe("2026-07-03T09:00:00Z");
  });

  it("does not count last week's Sunday when today is Monday", () => {
    const monday = new Date("2026-07-06T12:00:00Z");
    const sundayTask = [task("2026-07-05T09:00:00Z", 2)];

    const stats = computeDashboardStats(sundayTask, [], "UTC", monday);

    expect(stats.weekMs).toBe(0);
    expect(stats.monthMs).toBe(2 * HOUR);
  });

  it("respects the user's time zone for day boundaries", () => {
    // 23:30 UTC on Jul 6 is already Jul 7 in Tokyo
    const lateTask = [task("2026-07-06T23:30:00Z", 1)];

    const stats = computeDashboardStats(lateTask, [], "Asia/Tokyo", NOW);

    expect(stats.todayMs).toBe(1 * HOUR);
  });

  it("returns empty stats when the user has no tasks or projects", () => {
    const stats = computeDashboardStats([], [], "UTC", NOW);

    expect(stats.todayMs).toBe(0);
    expect(stats.mostActiveProject).toBeNull();
    expect(stats.timeByProject).toEqual([]);
    expect(stats.recentTasks).toEqual([]);
    expect(stats.last7Days).toHaveLength(7);
  });
});
