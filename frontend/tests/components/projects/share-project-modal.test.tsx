import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShareProjectModal } from "@/components/projects/share-project-modal";
import { shareProject } from "@/services/project-service";
import type { Project } from "@/types/project";

jest.mock("@/services/project-service");

const mockedShareProject = shareProject as jest.MockedFunction<
  typeof shareProject
>;

const project: Project = {
  id: 1,
  name: "University",
  parentProjectId: null,
  members: [
    {
      userId: 1,
      firstName: "John",
      lastName: "Doe",
      email: "john@example.com",
      role: "OWNER",
    },
    {
      userId: 2,
      firstName: "Jane",
      lastName: "Roe",
      email: "jane@example.com",
      role: "MEMBER",
    },
  ],
};

function renderModal(onShared = jest.fn(), onOpenChange = jest.fn()) {
  render(
    <ShareProjectModal
      project={project}
      open
      onOpenChange={onOpenChange}
      onShared={onShared}
    />
  );
  return { onShared, onOpenChange };
}

describe("ShareProjectModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("lists all project members with their avatars and roles", () => {
    renderModal();

    expect(screen.getByText("John Doe")).toBeInTheDocument();
    expect(screen.getByText("Jane Roe")).toBeInTheDocument();
    expect(screen.getByTitle("John Doe")).toHaveTextContent("JD");
    expect(screen.getByTitle("Jane Roe")).toHaveTextContent("JR");
    expect(screen.getByText("Owner")).toBeInTheDocument();
    expect(screen.getByText("Member")).toBeInTheDocument();
  });

  it("shares the project with the entered email", async () => {
    const user = userEvent.setup();
    mockedShareProject.mockResolvedValue({ ok: true, data: project });
    const { onShared } = renderModal();

    await user.type(screen.getByLabelText("Email"), "new@example.com");
    await user.click(screen.getByRole("button", { name: "Share" }));

    expect(mockedShareProject).toHaveBeenCalledWith(1, "new@example.com");
    expect(onShared).toHaveBeenCalled();
  });

  it("shows the error when the user is not found", async () => {
    const user = userEvent.setup();
    mockedShareProject.mockResolvedValue({
      ok: false,
      errors: { email: "User not found" },
    });
    const { onShared } = renderModal();

    await user.type(screen.getByLabelText("Email"), "ghost@example.com");
    await user.click(screen.getByRole("button", { name: "Share" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "User not found"
    );
    expect(onShared).not.toHaveBeenCalled();
  });

  it("shows the error when the user is already in the project", async () => {
    const user = userEvent.setup();
    mockedShareProject.mockResolvedValue({
      ok: false,
      errors: { email: "User already exists in project" },
    });
    renderModal();

    await user.type(screen.getByLabelText("Email"), "jane@example.com");
    await user.click(screen.getByRole("button", { name: "Share" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "User already exists in project"
    );
  });

  it("validates the email before calling the API", async () => {
    const user = userEvent.setup();
    const { onShared } = renderModal();

    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Share" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email address"
    );
    expect(mockedShareProject).not.toHaveBeenCalled();
    expect(onShared).not.toHaveBeenCalled();
  });

  it("does not submit an empty email", async () => {
    renderModal();

    expect(screen.getByRole("button", { name: "Share" })).toBeDisabled();
    expect(mockedShareProject).not.toHaveBeenCalled();
  });

  it("closes and resets when cancel is clicked", async () => {
    const user = userEvent.setup();
    const { onOpenChange } = renderModal();

    await user.type(screen.getByLabelText("Email"), "typo@example.com");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mockedShareProject).not.toHaveBeenCalled();
  });
});
