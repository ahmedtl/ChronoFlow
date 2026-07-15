import { render, screen } from "@testing-library/react";
import ProjectsPage from "@/app/dashboard/projects/page";
import { backendFetch } from "@/services/backend-api";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";

jest.mock("@/services/backend-api");
jest.mock("@/services/task-service");

const mockedBackendFetch = backendFetch as jest.MockedFunction<
  typeof backendFetch
>;

describe("ProjectsPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("fetches the user's projects and renders the tree", async () => {
    mockedBackendFetch.mockResolvedValue({
      ok: true,
      json: async () => [
        { id: 1, name: "University", parentProjectId: null, members: [] },
      ],
    } as Response);

    render(<ConfirmDialogProvider>{await ProjectsPage()}</ConfirmDialogProvider>);

    expect(mockedBackendFetch).toHaveBeenCalledWith("/api/projects");
    expect(screen.getByText("University")).toBeInTheDocument();
  });

  it("renders the empty state when the fetch fails", async () => {
    mockedBackendFetch.mockResolvedValue({ ok: false } as Response);

    render(<ConfirmDialogProvider>{await ProjectsPage()}</ConfirmDialogProvider>);

    expect(screen.getByText(/No projects yet/)).toBeInTheDocument();
  });
});
