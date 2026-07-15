import type { ReactElement } from "react";
import { act, render as baseRender, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProjectsView } from "@/components/projects/projects-view";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";
import {
  createProject,
  deleteProject,
  getProjects,
  shareProject,
  updateProject,
} from "@/services/project-service";
import { deleteTask, getTaskPage, updateTask } from "@/services/task-service";
import { downloadCsv } from "@/lib/csv";
import { useAuthStore } from "@/store/auth-store";
import { useUserEvents } from "@/hooks/use-user-events";
import type { Project, ProjectMember } from "@/types/project";
import type { PagedTasks, Task } from "@/types/task";

jest.mock("@/services/project-service");
jest.mock("@/services/task-service");
jest.mock("@/hooks/use-user-events");
jest.mock("@/lib/csv", () => ({
  ...jest.requireActual("@/lib/csv"),
  downloadCsv: jest.fn(),
}));

const mockedGetProjects = getProjects as jest.MockedFunction<typeof getProjects>;
const mockedCreateProject = createProject as jest.MockedFunction<typeof createProject>;
const mockedUpdateProject = updateProject as jest.MockedFunction<typeof updateProject>;
const mockedDeleteProject = deleteProject as jest.MockedFunction<typeof deleteProject>;
const mockedShareProject = shareProject as jest.MockedFunction<typeof shareProject>;
const mockedGetTaskPage = getTaskPage as jest.MockedFunction<typeof getTaskPage>;
const mockedUpdateTask = updateTask as jest.MockedFunction<typeof updateTask>;
const mockedDeleteTask = deleteTask as jest.MockedFunction<typeof deleteTask>;
const mockedDownloadCsv = downloadCsv as jest.MockedFunction<typeof downloadCsv>;
const mockedUseUserEvents = useUserEvents as jest.MockedFunction<typeof useUserEvents>;

const ownerMember: ProjectMember = {
  userId: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  role: "OWNER",
};

const otherOwner: ProjectMember = {
  userId: 2,
  firstName: "Jane",
  lastName: "Roe",
  email: "jane@example.com",
  role: "OWNER",
};

const initialProjects: Project[] = [
  { id: 1, name: "University", parentProjectId: null, members: [ownerMember] },
  { id: 2, name: "SE2", parentProjectId: 1, members: [ownerMember] },
  { id: 3, name: "Freelance", parentProjectId: null, members: [ownerMember] },
];

// owned by Jane and shared with the current user as MEMBER
const sharedProject: Project = {
  id: 4,
  name: "Team",
  parentProjectId: null,
  members: [otherOwner, { ...ownerMember, role: "MEMBER" }],
};

const taskOnSubproject: Task = {
  id: 10,
  name: "Write report",
  startTime: "2026-07-04T09:00:00.000Z",
  endTime: "2026-07-04T10:00:00.000Z",
  projectIds: [2],
  userId: 1,
};

function taskPage(content: Task[], overrides: Partial<PagedTasks> = {}): PagedTasks {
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

function render(ui: ReactElement) {
  return baseRender(<ConfirmDialogProvider>{ui}</ConfirmDialogProvider>);
}

function renderView() {
  return render(<ProjectsView initialProjects={initialProjects} />);
}

describe("ProjectsView", () => {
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
    mockedGetProjects.mockResolvedValue({ ok: true, data: initialProjects });
    mockedGetTaskPage.mockResolvedValue({ ok: true, data: taskPage([]) });
  });

  it("renders root projects with their children visible by default", () => {
    renderView();

    expect(screen.getByText("University")).toBeInTheDocument();
    expect(screen.getByText("SE2")).toBeInTheDocument();
    expect(screen.getByText("Freelance")).toBeInTheDocument();
  });

  it("shows an empty state when there are no projects", () => {
    render(<ProjectsView initialProjects={[]} />);

    expect(screen.getByText(/No projects yet/)).toBeInTheDocument();
  });

  it("collapses and expands a project with children", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(
      screen.getByRole("button", { name: "Collapse University" })
    );
    expect(screen.queryByText("SE2")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Expand University" }));
    expect(screen.getByText("SE2")).toBeInTheDocument();
  });

  it("shows the task table and stats when a project is selected", async () => {
    const user = userEvent.setup();
    renderView();

    expect(
      screen.getByText("Select a project from the sidebar.")
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "SE2" }));

    expect(screen.getByRole("heading", { name: "SE2" })).toBeInTheDocument();
    expect(await screen.findByText("0m")).toBeInTheDocument();
    expect(screen.getByText("0 tasks")).toBeInTheDocument();
    for (const header of ["Date", "Time", "Duration", "User", "Task"]) {
      expect(screen.getByText(header)).toBeInTheDocument();
    }
    expect(screen.getByText("No tasks yet.")).toBeInTheDocument();
    // the page is fetched for the selected project
    expect(mockedGetTaskPage).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: 2, page: 0 })
    );
  });

  it("displays the total tracked time reported by the backend", async () => {
    const user = userEvent.setup();
    mockedGetTaskPage.mockResolvedValue({
      ok: true,
      data: taskPage([taskOnSubproject], { totalTrackedTimeMs: 3_600_000 }),
    });
    renderView();

    await user.click(screen.getByRole("button", { name: "University" }));

    // "1h 00m" appears both as the total and as the row duration
    expect((await screen.findAllByText("1h 00m")).length).toBeGreaterThan(0);
    expect(screen.getByText("1 task")).toBeInTheDocument();
  });

  it("renders the tasks returned for the selected project", async () => {
    const user = userEvent.setup();
    mockedGetTaskPage.mockResolvedValue({
      ok: true,
      data: taskPage([taskOnSubproject]),
    });
    renderView();

    await user.click(screen.getByRole("button", { name: "University" }));

    expect(await screen.findByText("Write report")).toBeInTheDocument();
  });

  it("edits a task from the project detail view", async () => {
    const user = userEvent.setup();
    const renamed = { ...taskOnSubproject, name: "Write final report" };
    mockedGetTaskPage
      .mockResolvedValueOnce({ ok: true, data: taskPage([taskOnSubproject]) })
      .mockResolvedValue({ ok: true, data: taskPage([renamed]) });
    mockedUpdateTask.mockResolvedValue({ ok: true, data: renamed });
    renderView();

    await user.click(screen.getByRole("button", { name: "SE2" }));
    await user.click(
      await screen.findByRole("button", { name: "Edit Write report" })
    );
    const nameInput = screen.getByLabelText("Task name");
    await user.clear(nameInput);
    await user.type(nameInput, "Write final report");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(mockedUpdateTask).toHaveBeenCalledWith(
      taskOnSubproject.id,
      expect.objectContaining({ name: "Write final report" })
    );
    expect(await screen.findByText("Write final report")).toBeInTheDocument();
  });

  it("deletes a task from the project detail view", async () => {
    const user = userEvent.setup();
    mockedGetTaskPage
      .mockResolvedValueOnce({ ok: true, data: taskPage([taskOnSubproject]) })
      .mockResolvedValue({ ok: true, data: taskPage([]) });
    mockedDeleteTask.mockResolvedValue({ ok: true, data: null });
    renderView();

    await user.click(screen.getByRole("button", { name: "SE2" }));
    await user.click(
      await screen.findByRole("button", { name: "Delete Write report" })
    );
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect(mockedDeleteTask).toHaveBeenCalledWith(taskOnSubproject.id);
    await waitFor(() =>
      expect(screen.queryByText("Write report")).not.toBeInTheDocument()
    );
  });

  it("shows the parent project name in the details of a child project", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "SE2" }));

    expect(screen.getByText("← University")).toBeInTheDocument();
  });

  it("shows child project badges and navigates when one is clicked", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "University" }));
    await user.click(screen.getByRole("button", { name: "Open SE2" }));

    expect(screen.getByRole("heading", { name: "SE2" })).toBeInTheDocument();
    expect(screen.getByText("← University")).toBeInTheDocument();
  });

  it("creates a root project and selects it", async () => {
    const created: Project = {
      id: 4,
      name: "Thesis",
      parentProjectId: null,
      members: [ownerMember],
    };
    mockedCreateProject.mockResolvedValue({ ok: true, data: created });
    mockedGetProjects.mockResolvedValue({
      ok: true,
      data: [...initialProjects, created],
    });
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "New project" }));
    await user.type(screen.getByLabelText("Project name"), "Thesis");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(mockedCreateProject).toHaveBeenCalledWith({
      name: "Thesis",
      parentProjectId: null,
    });
    expect(
      await screen.findByRole("heading", { name: "Thesis" })
    ).toBeInTheDocument();
  });

  it("creates a subproject by picking a parent in the dropdown", async () => {
    const created: Project = {
      id: 4,
      name: "Exam prep",
      parentProjectId: 3,
      members: [ownerMember],
    };
    mockedCreateProject.mockResolvedValue({ ok: true, data: created });
    mockedGetProjects.mockResolvedValue({
      ok: true,
      data: [...initialProjects, created],
    });
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "New project" }));
    await user.type(screen.getByLabelText("Project name"), "Exam prep");
    await user.selectOptions(screen.getByLabelText("Parent project"), "3");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(mockedCreateProject).toHaveBeenCalledWith({
      name: "Exam prep",
      parentProjectId: 3,
    });
  });

  it("preselects the parent when adding a subproject from the tree", async () => {
    const created: Project = {
      id: 4,
      name: "Exam prep",
      parentProjectId: 1,
      members: [ownerMember],
    };
    mockedCreateProject.mockResolvedValue({ ok: true, data: created });
    mockedGetProjects.mockResolvedValue({
      ok: true,
      data: [...initialProjects, created],
    });
    const user = userEvent.setup();
    renderView();

    await user.click(
      screen.getByRole("button", { name: "Add subproject to University" })
    );
    expect(screen.getByLabelText("Parent project")).toHaveValue("1");

    await user.type(screen.getByLabelText("Project name"), "Exam prep");
    await user.keyboard("{Enter}");

    expect(mockedCreateProject).toHaveBeenCalledWith({
      name: "Exam prep",
      parentProjectId: 1,
    });
    expect(
      await screen.findByRole("button", { name: "Exam prep" })
    ).toBeInTheDocument();
  });

  it("renames a project", async () => {
    const renamed: Project = {
      id: 2,
      name: "SE2 Lecture",
      parentProjectId: 1,
      members: [ownerMember],
    };
    mockedUpdateProject.mockResolvedValue({ ok: true, data: renamed });
    mockedGetProjects.mockResolvedValue({
      ok: true,
      data: [initialProjects[0], renamed, initialProjects[2]],
    });
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "Rename SE2" }));
    const input = screen.getByLabelText("Project name");
    await user.clear(input);
    await user.type(input, "SE2 Lecture");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(mockedUpdateProject).toHaveBeenCalledWith(2, {
      name: "SE2 Lecture",
      parentProjectId: 1,
    });
    expect(await screen.findByText("SE2 Lecture")).toBeInTheDocument();
  });

  it("deletes a project after confirmation and clears its selection", async () => {
    mockedDeleteProject.mockResolvedValue({ ok: true, data: null });
    mockedGetProjects.mockResolvedValue({
      ok: true,
      data: [initialProjects[2]],
    });
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "University" }));
    await user.click(
      screen.getByRole("button", { name: "Delete University" })
    );
    await user.click(await screen.findByRole("button", { name: "Delete" }));

    expect(mockedDeleteProject).toHaveBeenCalledWith(1);
    await waitFor(() =>
      expect(screen.queryByText("University")).not.toBeInTheDocument()
    );
    expect(
      screen.getByText("Select a project from the sidebar.")
    ).toBeInTheDocument();
  });

  it("does not delete when the confirmation is cancelled", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(
      screen.getByRole("button", { name: "Delete University" })
    );
    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(mockedDeleteProject).not.toHaveBeenCalled();
  });

  it("warns that chats and notifications are removed for all members when deleting a shared project", async () => {
    const sharedOwned: Project = {
      id: 5,
      name: "Group work",
      parentProjectId: null,
      members: [ownerMember, { ...otherOwner, role: "MEMBER" }],
    };
    const user = userEvent.setup();
    render(<ProjectsView initialProjects={[sharedOwned]} />);

    await user.click(screen.getByRole("button", { name: "Delete Group work" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(
        /its chat and related notifications will also be deleted/
      )
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/removed for all members/)
    ).toBeInTheDocument();
  });

  it("picks up shared and deleted projects instantly via user events", async () => {
    renderView();
    expect(screen.getByText("University")).toBeInTheDocument();

    // Someone shared "Team" with the user and deleted "University"
    mockedGetProjects.mockResolvedValue({
      ok: true,
      data: [initialProjects[2], sharedProject],
    });

    const onEvent = mockedUseUserEvents.mock.calls[0][0];
    await act(async () => {
      onEvent({ type: "PROJECT_SHARED" });
    });

    expect(screen.getByText("Team")).toBeInTheDocument();
    expect(screen.queryByText("University")).not.toBeInTheDocument();
    expect(mockedGetProjects).toHaveBeenCalled();
  });

  it("does not show the shared warning when deleting a private project", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "Delete Freelance" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByText(/shared/)).not.toBeInTheDocument();
  });

  it("shows an error message when creation fails", async () => {
    mockedCreateProject.mockResolvedValue({
      ok: false,
      errors: { parentProjectId: "Parent project not found" },
    });
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "New project" }));
    await user.type(screen.getByLabelText("Project name"), "Thesis");
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Parent project not found"
    );
    expect(screen.getByLabelText("Project name")).toBeInTheDocument();
  });

  it("shows the member avatars in the project header", async () => {
    const user = userEvent.setup();
    render(<ProjectsView initialProjects={[sharedProject]} />);

    await user.click(screen.getByRole("button", { name: "Team" }));

    // each member appears in the header and the breakdown
    expect(await screen.findAllByTitle("Jane Roe")).toHaveLength(2);
    expect(screen.getAllByTitle("John Doe")).toHaveLength(2);
    expect(screen.getAllByTitle("Jane Roe")[0]).toHaveTextContent("JR");
    expect(screen.getAllByTitle("John Doe")[0]).toHaveTextContent("JD");
  });

  it("shows the share button only to the project owner", async () => {
    const user = userEvent.setup();
    render(
      <ProjectsView initialProjects={[...initialProjects, sharedProject]} />
    );

    // owned project: share is available
    await user.click(screen.getByRole("button", { name: "University" }));
    expect(screen.getByRole("button", { name: /share/i })).toBeInTheDocument();

    // project shared by someone else: no share button, but export stays available
    await user.click(screen.getByRole("button", { name: "Team" }));
    expect(
      screen.queryByRole("button", { name: /share/i })
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export" })).toBeInTheDocument();
  });

  it("shows the chat button only on shared projects", async () => {
    const user = userEvent.setup();
    render(
      <ProjectsView initialProjects={[...initialProjects, sharedProject]} />
    );

    // single-member project: no chat button
    await user.click(screen.getByRole("button", { name: "University" }));
    expect(
      screen.queryByRole("button", { name: "Chat" })
    ).not.toBeInTheDocument();

    // shared project: chat is available
    await user.click(screen.getByRole("button", { name: "Team" }));
    expect(screen.getByRole("button", { name: "Chat" })).toBeInTheDocument();
  });

  it("hides rename, delete and subproject actions on projects the user does not own", () => {
    render(
      <ProjectsView initialProjects={[...initialProjects, sharedProject]} />
    );

    expect(
      screen.getByRole("button", { name: "Rename University" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Rename Team" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete Team" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add subproject to Team" })
    ).not.toBeInTheDocument();
  });

  it("marks shared projects with an indicator in the tree", () => {
    render(
      <ProjectsView initialProjects={[...initialProjects, sharedProject]} />
    );

    // "Team" is shared (two members); the others are not
    expect(screen.getAllByText("Shared project")).toHaveLength(1);
  });

  it("shares a project by email through the share modal", async () => {
    const user = userEvent.setup();
    const shared: Project = {
      ...initialProjects[0],
      members: [ownerMember, { ...otherOwner, role: "MEMBER" }],
    };
    mockedShareProject.mockResolvedValue({ ok: true, data: shared });
    mockedGetProjects.mockResolvedValue({
      ok: true,
      data: [shared, initialProjects[1], initialProjects[2]],
    });
    renderView();

    await user.click(screen.getByRole("button", { name: "University" }));
    await user.click(screen.getByRole("button", { name: /share/i }));
    await user.type(
      await screen.findByLabelText("Email"),
      "jane@example.com"
    );
    await user.click(screen.getByRole("button", { name: "Share" }));

    expect(mockedShareProject).toHaveBeenCalledWith(1, "jane@example.com");
    // the project list is refreshed so the new member appears
    await waitFor(() => expect(mockedGetProjects).toHaveBeenCalled());
  });

  it("shows the share error when the invited user does not exist", async () => {
    const user = userEvent.setup();
    mockedShareProject.mockResolvedValue({
      ok: false,
      errors: { email: "User not found" },
    });
    renderView();

    await user.click(screen.getByRole("button", { name: "University" }));
    await user.click(screen.getByRole("button", { name: /share/i }));
    await user.type(
      await screen.findByLabelText("Email"),
      "ghost@example.com"
    );
    await user.click(screen.getByRole("button", { name: "Share" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "User not found"
    );
  });

  it("shows the avatar of the user who worked on each task", async () => {
    const user = userEvent.setup();
    const theirTask: Task = {
      id: 21,
      name: "Their shared work",
      startTime: "2026-07-04T11:00:00.000Z",
      endTime: "2026-07-04T12:00:00.000Z",
      projectIds: [4],
      userId: 2,
    };
    mockedGetTaskPage.mockResolvedValue({
      ok: true,
      data: taskPage([theirTask], {
        memberTotals: [{ userId: 2, totalTrackedTimeMs: 3_600_000 }],
      }),
    });
    render(<ProjectsView initialProjects={[sharedProject]} />);

    await user.click(screen.getByRole("button", { name: "Team" }));

    expect(await screen.findByText("User")).toBeInTheDocument();
    // Jane appears in the header, the breakdown and on her task row
    expect(screen.getAllByTitle("Jane Roe")).toHaveLength(3);
    // John has no task row, so he only appears in the header and the breakdown
    expect(screen.getAllByTitle("John Doe")).toHaveLength(2);
  });

  it("requests a filtered page when the date range changes", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "University" }));
    await screen.findByText("No tasks yet.");
    mockedGetTaskPage.mockClear();

    await user.type(screen.getByLabelText("From date"), "2026-07-01");

    await waitFor(() => {
      const params = mockedGetTaskPage.mock.calls.at(-1)?.[0];
      expect(params?.from).toBeDefined();
      expect(params?.page).toBe(0);
    });
  });

  it("filters tasks by member and shows everything again via the All button", async () => {
    const user = userEvent.setup();
    const myTask: Task = {
      id: 20,
      name: "My shared work",
      startTime: "2026-07-04T09:00:00.000Z",
      endTime: "2026-07-04T10:00:00.000Z",
      projectIds: [4],
      userId: 1,
    };
    const theirTask: Task = {
      id: 21,
      name: "Their shared work",
      startTime: "2026-07-04T11:00:00.000Z",
      endTime: "2026-07-04T13:00:00.000Z",
      projectIds: [4],
      userId: 2,
    };
    mockedGetTaskPage.mockImplementation(async (params) =>
      params.userId === 2
        ? {
            ok: true,
            data: taskPage([theirTask], {
              memberTotals: [{ userId: 2, totalTrackedTimeMs: 7_200_000 }],
            }),
          }
        : {
            ok: true,
            data: taskPage([myTask, theirTask], {
              memberTotals: [
                { userId: 1, totalTrackedTimeMs: 3_600_000 },
                { userId: 2, totalTrackedTimeMs: 7_200_000 },
              ],
            }),
          }
    );
    render(<ProjectsView initialProjects={[sharedProject]} />);

    await user.click(screen.getByRole("button", { name: "Team" }));
    expect(await screen.findByText("My shared work")).toBeInTheDocument();
    expect(screen.getByText("Their shared work")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Filter by Jane Roe" }));
    expect(await screen.findByText("Their shared work")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText("My shared work")).not.toBeInTheDocument()
    );

    await user.click(screen.getByRole("button", { name: "All" }));
    expect(await screen.findByText("My shared work")).toBeInTheDocument();
  });

  it("shows a per-member time breakdown from the backend totals", async () => {
    const user = userEvent.setup();
    mockedGetTaskPage.mockResolvedValue({
      ok: true,
      data: taskPage([], {
        memberTotals: [
          { userId: 1, totalTrackedTimeMs: 3_600_000 },
          { userId: 2, totalTrackedTimeMs: 7_200_000 },
        ],
      }),
    });
    render(<ProjectsView initialProjects={[sharedProject]} />);

    await user.click(screen.getByRole("button", { name: "Team" }));

    const johnChip = await screen.findByRole("button", {
      name: "Filter by John Doe",
    });
    const janeChip = screen.getByRole("button", { name: "Filter by Jane Roe" });
    expect(within(johnChip).getByText("1h 00m")).toBeInTheDocument();
    expect(within(janeChip).getByText("2h 00m")).toBeInTheDocument();
  });

  it("hides the member filter and breakdown on single-member projects", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("button", { name: "University" }));

    expect(screen.getByLabelText("From date")).toBeInTheDocument();
    expect(screen.getByLabelText("To date")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Filter by/ })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "All" })
    ).not.toBeInTheDocument();
  });

  it("exports project and subproject tasks as CSV from the export modal", async () => {
    const user = userEvent.setup();
    mockedGetTaskPage.mockResolvedValue({
      ok: true,
      data: taskPage([taskOnSubproject]),
    });
    renderView();

    await user.click(screen.getByRole("button", { name: "University" }));
    await user.click(screen.getByRole("button", { name: "Export" }));
    expect(
      await screen.findByRole("heading", { name: "Export tasks" })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All time" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Export CSV" })).toBeEnabled()
    );
    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(mockedDownloadCsv).toHaveBeenCalledTimes(1);
    const [filename, csv] = mockedDownloadCsv.mock.calls[0];
    expect(filename).toBe("University_all.csv");
    expect(csv).toContain("Task,User,Start time,End time,Duration,Projects");
    expect(csv).toContain("Write report");
    expect(csv).toContain("John Doe");
    expect(csv).toContain("SE2");
  });

  it("shows task times in the viewer's preferred time zone", async () => {
    const user = userEvent.setup();
    useAuthStore.setState({
      user: {
        id: 1,
        firstName: "John",
        lastName: "Doe",
        email: "john@example.com",
        preferredTimeZone: "Asia/Tokyo",
      },
    });
    // 09:00–10:00 UTC is 18:00–19:00 in Tokyo
    mockedGetTaskPage.mockResolvedValue({
      ok: true,
      data: taskPage([taskOnSubproject]),
    });
    renderView();

    await user.click(screen.getByRole("button", { name: "SE2" }));

    expect((await screen.findAllByText(/18:00/)).length).toBeGreaterThan(0);
  });

  it("hides edit and delete actions for tasks created by other users", async () => {
    const user = userEvent.setup();
    const myTask: Task = {
      id: 20,
      name: "My shared work",
      startTime: "2026-07-04T09:00:00.000Z",
      endTime: "2026-07-04T10:00:00.000Z",
      projectIds: [4],
      userId: 1,
    };
    const theirTask: Task = {
      id: 21,
      name: "Their shared work",
      startTime: "2026-07-04T11:00:00.000Z",
      endTime: "2026-07-04T12:00:00.000Z",
      projectIds: [4],
      userId: 2,
    };
    mockedGetTaskPage.mockResolvedValue({
      ok: true,
      data: taskPage([myTask, theirTask]),
    });
    render(<ProjectsView initialProjects={[sharedProject]} />);

    await user.click(screen.getByRole("button", { name: "Team" }));

    expect(await screen.findByText("Their shared work")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Edit My shared work" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Delete My shared work" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit Their shared work" })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete Their shared work" })
    ).not.toBeInTheDocument();
  });
});
