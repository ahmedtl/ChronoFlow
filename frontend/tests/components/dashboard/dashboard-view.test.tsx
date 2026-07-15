import { act, render, screen } from "@testing-library/react";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { getDailyActivity } from "@/services/dashboard-service";
import { getProjects } from "@/services/project-service";
import { getTasks } from "@/services/task-service";
import { useAuthStore } from "@/store/auth-store";
import { useUserEvents } from "@/hooks/use-user-events";
import type { Project } from "@/types/project";
import type { Task } from "@/types/task";

jest.mock("@/services/dashboard-service");
jest.mock("@/services/project-service");
jest.mock("@/services/task-service");
jest.mock("@/hooks/use-user-events");

const mockedGetDailyActivity = getDailyActivity as jest.MockedFunction<
  typeof getDailyActivity
>;
const mockedGetProjects = getProjects as jest.MockedFunction<typeof getProjects>;
const mockedGetTasks = getTasks as jest.MockedFunction<typeof getTasks>;
const mockedUseUserEvents = useUserEvents as jest.MockedFunction<typeof useUserEvents>;

const user = {
  id: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  preferredTimeZone: "UTC",
};

const owner = {
  userId: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  role: "OWNER" as const,
};

const projects: Project[] = [
  { id: 1, name: "University", parentProjectId: null, members: [owner] },
  {
    id: 2,
    name: "Team",
    parentProjectId: null,
    members: [
      owner,
      { ...owner, userId: 2, email: "jane@example.com", role: "MEMBER" as const },
    ],
  },
];

function hoursAgoTask(id: number, name: string, hours: number, projectIds: number[]): Task {
  const end = new Date();
  const start = new Date(end.getTime() - hours * 3600000);
  return {
    id,
    name,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    projectIds,
    userId: 1,
  };
}

const tasks: Task[] = [
  hoursAgoTask(1, "Write report", 2, [1]),
  hoursAgoTask(2, "Team sync", 1, [2]),
];

describe("DashboardView", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ user });
    mockedGetDailyActivity.mockResolvedValue({ ok: true, data: [] });
  });

  it("renders the summary cards with the user's metrics", () => {
    render(<DashboardView initialTasks={tasks} initialProjects={projects} />);

    expect(screen.getByText("Total tracked")).toBeInTheDocument();
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("This week")).toBeInTheDocument();
    expect(screen.getByText("This month")).toBeInTheDocument();
    // "Projects" appears both as a stat label and a table header
    expect(screen.getAllByText("Projects").length).toBeGreaterThan(0);
    expect(screen.getByText("Shared projects")).toBeInTheDocument();
    expect(screen.getByText("Tracked tasks")).toBeInTheDocument();
    expect(screen.getByText("Most active project")).toBeInTheDocument();
    // 3h tracked today across both tasks (both started today)
    expect(screen.getAllByText("3h 00m").length).toBeGreaterThan(0);
    // most active project is University (2h vs 1h)
    expect(screen.getAllByText("University").length).toBeGreaterThan(0);
  });

  it("renders both charts and the activity heatmap", async () => {
    mockedGetDailyActivity.mockResolvedValue({
      ok: true,
      data: [{ date: "2026-07-06", totalTimeMs: 3600000, taskCount: 1 }],
    });

    await act(async () => {
      render(<DashboardView initialTasks={tasks} initialProjects={projects} />);
    });

    expect(screen.getByText("Tracked time — last 7 days")).toBeInTheDocument();
    expect(screen.getByText("Time by project")).toBeInTheDocument();
    expect(screen.getByText("Activity")).toBeInTheDocument();
    expect(mockedGetDailyActivity).toHaveBeenCalledWith("UTC");
    expect(
      document.querySelector('[data-date="2026-07-06"]')
    ).toBeInTheDocument();
  });

  it("shows empty states when the user has no data", () => {
    render(<DashboardView initialTasks={[]} initialProjects={[]} />);

    expect(screen.getByText("No tracked time yet")).toBeInTheDocument();
    expect(
      screen.getByText("No time tracked in the last 7 days.")
    ).toBeInTheDocument();
  });

  it("computes a running task's time from the server clock snapshot", () => {
    // Seeding `now` from the server keeps running-task durations identical
    // between the server HTML and the first client render (no hydration
    // mismatch). The elapsed time is a deterministic 90 minutes from the
    // snapshot, independent of the browser clock.
    const start = Date.UTC(2026, 6, 8, 10, 0, 0);
    const serverNow = start + 90 * 60_000;
    const running: Task = {
      id: 9,
      name: "Focus session",
      startTime: new Date(start).toISOString(),
      endTime: null,
      projectIds: [1],
      userId: 1,
    };

    render(
      <DashboardView
        initialTasks={[running]}
        initialProjects={projects}
        serverNow={serverNow}
      />,
    );

    expect(screen.getAllByText("1h 30m").length).toBeGreaterThan(0);
  });

  it("re-fetches when another user changes shared data", async () => {
    mockedGetTasks.mockResolvedValue({
      ok: true,
      data: [...tasks, hoursAgoTask(3, "New shared task", 1, [2])],
    });
    mockedGetProjects.mockResolvedValue({ ok: true, data: projects });
    render(<DashboardView initialTasks={tasks} initialProjects={projects} />);

    const onEvent = mockedUseUserEvents.mock.calls[0][0];
    await act(async () => {
      onEvent({ type: "TASKS_CHANGED" });
    });

    expect(mockedGetTasks).toHaveBeenCalledWith("own");
    expect(mockedGetProjects).toHaveBeenCalled();
    // initial load + event-driven refresh of the heatmap aggregates
    expect(mockedGetDailyActivity).toHaveBeenCalledTimes(2);
    // total tracked time now includes the new 1h shared task (2h + 1h + 1h)
    expect(screen.getAllByText("4h 00m").length).toBeGreaterThan(0);
  });
});
