import type { ReactElement } from "react";
import { fireEvent, render as baseRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimerView } from "@/components/tasks/timer-view";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";
import {
  createTask,
  deleteTask,
  getRunningTask,
  getTaskPage,
  updateTask,
} from "@/services/task-service";
import { useAuthStore } from "@/store/auth-store";
import type { Project } from "@/types/project";
import type { PagedTasks, Task } from "@/types/task";

jest.mock("@/services/task-service");

const mockedGetTaskPage = getTaskPage as jest.MockedFunction<typeof getTaskPage>;
const mockedGetRunningTask = getRunningTask as jest.MockedFunction<
  typeof getRunningTask
>;
const mockedCreateTask = createTask as jest.MockedFunction<typeof createTask>;
const mockedUpdateTask = updateTask as jest.MockedFunction<typeof updateTask>;
const mockedDeleteTask = deleteTask as jest.MockedFunction<typeof deleteTask>;

const ownerMember = {
  userId: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  role: "OWNER" as const,
};

const projects: Project[] = [
  { id: 1, name: "University", parentProjectId: null, members: [ownerMember] },
  { id: 2, name: "Freelance", parentProjectId: null, members: [ownerMember] },
];

function isoMinutesAgo(minutes: number): string {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const time = Date.now() - minutes * 60_000;
  return new Date(Math.max(time, startOfToday.getTime())).toISOString();
}

function finishedTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    name: "Write report",
    startTime: isoMinutesAgo(120),
    endTime: isoMinutesAgo(60),
    projectIds: [1],
    userId: 1,
    ...overrides,
  };
}

function runningTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 2,
    name: "Focus session",
    startTime: isoMinutesAgo(10),
    endTime: null,
    projectIds: [2],
    userId: 1,
    ...overrides,
  };
}

function pageOf(content: Task[], overrides: Partial<PagedTasks> = {}): PagedTasks {
  return {
    content,
    page: 0,
    size: 10,
    totalElements: content.length,
    totalPages: content.length > 0 ? 1 : 0,
    first: true,
    last: true,
    totalTrackedTimeMs: 0,
    memberTotals: [],
    ...overrides,
  };
}

// TimerView deletes tasks through the shared confirmation modal via
// useConfirm; wrap all renders in its provider.
function render(ui: ReactElement) {
  return baseRender(<ConfirmDialogProvider>{ui}</ConfirmDialogProvider>);
}

describe("TimerView", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      user: {
        id: 1,
        firstName: "John",
        lastName: "Doe",
        email: "john@example.com",
        preferredTimeZone: null,
      },
    });
    mockedGetTaskPage.mockResolvedValue({ ok: true, data: pageOf([]) });
    mockedGetRunningTask.mockResolvedValue({ ok: true, data: null });
  });

  it("loads today's own tasks page from the backend", async () => {
    mockedGetTaskPage.mockResolvedValue({
      ok: true,
      data: pageOf([finishedTask()]),
    });
    render(<TimerView projects={projects} />);

    expect(await screen.findByText("Write report")).toBeInTheDocument();
    const params = mockedGetTaskPage.mock.calls[0][0];
    expect(params.scope).toBe("own");
    expect(params.page).toBe(0);
    expect(params.from).toBeDefined();
    expect(params.to).toBeDefined();
  });

  it("starts the timer with the current timestamp and selected projects", async () => {
    const user = userEvent.setup();
    const created = runningTask({ name: "New work", projectIds: [1] });
    mockedCreateTask.mockResolvedValue({ ok: true, data: created });
    // mount: nothing running; after start: the created task is running
    mockedGetRunningTask.mockResolvedValueOnce({ ok: true, data: null });
    mockedGetRunningTask.mockResolvedValue({ ok: true, data: created });
    render(<TimerView projects={projects} />);

    await user.type(screen.getByLabelText("What are you working on?"), "New work");
    await user.click(screen.getByRole("button", { name: /projects/i }));
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "University" })
    );
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /start/i }));

    expect(mockedCreateTask).toHaveBeenCalledWith({
      name: "New work",
      startTime: expect.any(String),
      endTime: null,
      projectIds: [1],
    });
    expect(
      await screen.findByRole("button", { name: /stop/i })
    ).toBeInTheDocument();
  });

  it("resumes a running task from the backend", async () => {
    mockedGetRunningTask.mockResolvedValue({ ok: true, data: runningTask() });
    render(<TimerView projects={projects} />);

    expect(
      await screen.findByRole("button", { name: /stop/i })
    ).toBeInTheDocument();
    const input = screen.getByLabelText("What are you working on?");
    expect(input).toHaveValue("Focus session");
    expect(input).toBeDisabled();
  });

  it("stops the running task with an end time and the selected projects", async () => {
    const user = userEvent.setup();
    const running = runningTask();
    mockedGetRunningTask.mockResolvedValueOnce({ ok: true, data: running });
    mockedGetRunningTask.mockResolvedValue({ ok: true, data: null });
    mockedUpdateTask.mockResolvedValue({
      ok: true,
      data: { ...running, endTime: isoMinutesAgo(0) },
    });
    render(<TimerView projects={projects} />);

    await user.click(await screen.findByRole("button", { name: /stop/i }));

    expect(mockedUpdateTask).toHaveBeenCalledWith(running.id, {
      name: running.name,
      startTime: running.startTime,
      endTime: expect.any(String),
      projectIds: running.projectIds,
    });
    expect(
      await screen.findByRole("button", { name: /start/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("What are you working on?")).toHaveValue("");
  });

  it("creates a manual entry with the entered times", async () => {
    const user = userEvent.setup();
    mockedCreateTask.mockResolvedValue({
      ok: true,
      data: finishedTask({ id: 5, name: "Standup", projectIds: [] }),
    });
    render(<TimerView projects={projects} />);

    await user.click(screen.getByRole("button", { name: /add entry/i }));
    await user.type(screen.getByLabelText("Task name"), "Standup");
    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-07-04T09:00" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-07-04T09:15" },
    });
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(mockedCreateTask).toHaveBeenCalledWith({
      name: "Standup",
      startTime: new Date("2026-07-04T09:00").toISOString(),
      endTime: new Date("2026-07-04T09:15").toISOString(),
      projectIds: [],
    });
  });

  it("rejects a manual entry whose end time is before its start time", async () => {
    const user = userEvent.setup();
    render(<TimerView projects={projects} />);

    await user.click(screen.getByRole("button", { name: /add entry/i }));
    await user.type(screen.getByLabelText("Task name"), "Standup");
    fireEvent.change(screen.getByLabelText("Start"), {
      target: { value: "2026-07-04T09:15" },
    });
    fireEvent.change(screen.getByLabelText("End"), {
      target: { value: "2026-07-04T09:00" },
    });
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(
      await screen.findByText("End time must not be before start time.")
    ).toBeInTheDocument();
    expect(mockedCreateTask).not.toHaveBeenCalled();
  });

  it("edits a task from the list", async () => {
    const user = userEvent.setup();
    const task = finishedTask();
    mockedGetTaskPage.mockResolvedValue({ ok: true, data: pageOf([task]) });
    mockedUpdateTask.mockResolvedValue({
      ok: true,
      data: { ...task, name: "Write final report" },
    });
    render(<TimerView projects={projects} />);

    await user.click(
      await screen.findByRole("button", { name: `Edit ${task.name}` })
    );
    const nameInput = screen.getByLabelText("Task name");
    await user.clear(nameInput);
    await user.type(nameInput, "Write final report");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(mockedUpdateTask).toHaveBeenCalledWith(
      task.id,
      expect.objectContaining({ name: "Write final report", projectIds: [1] })
    );
  });

  it("deletes a task after confirmation", async () => {
    const user = userEvent.setup();
    const task = finishedTask();
    mockedGetTaskPage.mockResolvedValue({ ok: true, data: pageOf([task]) });
    mockedDeleteTask.mockResolvedValue({ ok: true, data: null });
    render(<TimerView projects={projects} />);

    await user.click(
      await screen.findByRole("button", { name: `Delete ${task.name}` })
    );
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect(mockedDeleteTask).toHaveBeenCalledWith(task.id);
  });

  it("navigates between pages of today's entries", async () => {
    const user = userEvent.setup();
    const page1 = pageOf([finishedTask({ id: 1, name: "Task A" })], {
      totalElements: 12,
      totalPages: 2,
      last: false,
    });
    const page2 = pageOf([finishedTask({ id: 2, name: "Task B" })], {
      page: 1,
      totalElements: 12,
      totalPages: 2,
      first: false,
      last: true,
    });
    mockedGetTaskPage.mockImplementation(async (params) => ({
      ok: true,
      data: params.page === 0 ? page1 : page2,
    }));
    render(<TimerView projects={projects} />);

    expect(await screen.findByText("Task A")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next page" }));

    expect(await screen.findByText("Task B")).toBeInTheDocument();
  });

  it("shows a server error when starting fails", async () => {
    const user = userEvent.setup();
    mockedCreateTask.mockResolvedValue({
      ok: false,
      errors: { projectIds: "One or more projects were not found" },
    });
    render(<TimerView projects={projects} />);

    await user.type(screen.getByLabelText("What are you working on?"), "New work");
    await user.click(screen.getByRole("button", { name: /start/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "One or more projects were not found"
    );
  });
});
