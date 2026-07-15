import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfilePage from "@/app/dashboard/profile/page";

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = jest.fn() as jest.Mock;
});

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  {
    current = "oldPassword123",
    next = "newPassword123",
    confirm = next,
  }: { current?: string; next?: string; confirm?: string } = {}
) {
  if (current) await user.type(screen.getByLabelText("Current password"), current);
  if (next) await user.type(screen.getByLabelText("New password"), next);
  if (confirm) await user.type(screen.getByLabelText("Confirm new password"), confirm);
  await user.click(screen.getByRole("button", { name: /update password/i }));
}

describe("ProfilePage", () => {
  it("shows validation errors without calling the API", async () => {
    const user = userEvent.setup();
    render(<ProfilePage />);

    await fillForm(user, { current: "", next: "short", confirm: "different" });

    expect(
      await screen.findByText("Current password is required")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Password must be at least 8 characters")
    ).toBeInTheDocument();
    // PasswordMatch renders the same text, so target the error paragraph
    expect(document.getElementById("confirmPassword-error")).toHaveTextContent(
      "Passwords do not match"
    );
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("updates the password and shows a success message", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, status: 204 });
    const user = userEvent.setup();
    render(<ProfilePage />);

    await fillForm(user);

    expect(
      await screen.findByText("Password updated successfully.")
    ).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith("/api/user/password", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: "oldPassword123",
        newPassword: "newPassword123",
      }),
    });
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  });

  it("shows the backend error when the current password is wrong", async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        errors: { currentPassword: "Current password is incorrect" },
      }),
    });
    const user = userEvent.setup();
    render(<ProfilePage />);

    await fillForm(user, { current: "wrongPassword" });

    expect(
      await screen.findByText("Current password is incorrect")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Password updated successfully.")
    ).not.toBeInTheDocument();
  });

  it("switches between sections in place without leaving the page", async () => {
    const user = userEvent.setup();
    render(<ProfilePage />);

    // the change-password section is shown by default
    expect(screen.getByLabelText("Current password")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Preferred Time Zone" })
    );
    expect(screen.getByLabelText("Change time zone")).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Current password")
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Change Password" }));
    expect(screen.getByLabelText("Current password")).toBeInTheDocument();
  });
});
