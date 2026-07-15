import { render, screen } from "@testing-library/react";
import TimerPage from "@/app/dashboard/timer/page";
import { backendFetch } from "@/services/backend-api";
import { getRunningTask, getTaskPage } from "@/services/task-service";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";
import type { PagedTasks } from "@/types/task";

jest.mock("@/services/backend-api");
jest.mock("@/services/task-service");

const mockedBackendFetch = backendFetch as jest.MockedFunction<
  typeof backendFetch
>;
const mockedGetTaskPage = getTaskPage as jest.MockedFunction<typeof getTaskPage>;
const mockedGetRunningTask = getRunningTask as jest.MockedFunction<
  typeof getRunningTask
>;

const emptyPage: PagedTasks = {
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

describe("TimerPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedGetTaskPage.mockResolvedValue({ ok: true, data: emptyPage });
    mockedGetRunningTask.mockResolvedValue({ ok: true, data: null });
  });

  it("fetches the user's projects and renders the timer", async () => {
    mockedBackendFetch.mockResolvedValue({
      ok: true,
      json: async () => [],
    } as Response);

    render(<ConfirmDialogProvider>{await TimerPage()}</ConfirmDialogProvider>);

    expect(mockedBackendFetch).toHaveBeenCalledWith("/api/projects");
    expect(
      await screen.findByRole("button", { name: /start/i })
    ).toBeInTheDocument();
  });

  it("resumes a running task fetched from the backend", async () => {
    mockedBackendFetch.mockResolvedValue({
      ok: true,
      json: async () => [],
    } as Response);
    mockedGetRunningTask.mockResolvedValue({
      ok: true,
      data: {
        id: 1,
        name: "Write report",
        startTime: new Date().toISOString(),
        endTime: null,
        projectIds: [],
        userId: 1,
      },
    });

    render(<ConfirmDialogProvider>{await TimerPage()}</ConfirmDialogProvider>);

    expect(
      await screen.findByRole("button", { name: /stop/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("What are you working on?")).toHaveValue(
      "Write report"
    );
  });

  it("renders the idle timer when the project fetch fails", async () => {
    mockedBackendFetch.mockResolvedValue({ ok: false } as Response);

    render(<ConfirmDialogProvider>{await TimerPage()}</ConfirmDialogProvider>);

    expect(
      await screen.findByRole("button", { name: /start/i })
    ).toBeInTheDocument();
  });
});
