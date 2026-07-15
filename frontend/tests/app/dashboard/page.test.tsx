import { render, screen } from "@testing-library/react";
import DashboardPage from "@/app/dashboard/page";
import { backendFetch } from "@/services/backend-api";

jest.mock("@/services/backend-api");
jest.mock("@/services/dashboard-service", () => ({
  getDailyActivity: jest.fn().mockResolvedValue({ ok: true, data: [] }),
}));
jest.mock("@/hooks/use-user-events");

const mockedBackendFetch = backendFetch as jest.MockedFunction<
  typeof backendFetch
>;

describe("DashboardPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fetches the user's own tasks and projects and renders the dashboard", async () => {
    mockedBackendFetch.mockImplementation(async (path: string) =>
      ({
        ok: true,
        json: async () =>
          path === "/api/tasks?scope=own"
            ? [
                {
                  id: 1,
                  name: "Write report",
                  startTime: new Date().toISOString(),
                  endTime: new Date().toISOString(),
                  projectIds: [],
                  userId: 1,
                },
              ]
            : [],
      }) as Response
    );

    render(await DashboardPage());

    expect(mockedBackendFetch).toHaveBeenCalledWith("/api/tasks?scope=own");
    expect(mockedBackendFetch).toHaveBeenCalledWith("/api/projects");
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("Activity")).toBeInTheDocument();
  });

  it("renders empty dashboard when the fetches fail", async () => {
    mockedBackendFetch.mockResolvedValue({ ok: false } as Response);

    render(await DashboardPage());

    expect(
      screen.getByText("No time tracked in the last 7 days.")
    ).toBeInTheDocument();
  });
});
