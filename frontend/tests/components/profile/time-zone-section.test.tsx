import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimeZoneSection } from "@/components/profile/time-zone-section";
import { updateTimeZone } from "@/services/auth-service";
import { useAuthStore } from "@/store/auth-store";
import type { User } from "@/types/auth";

jest.mock("@/services/auth-service");

const mockedUpdateTimeZone = updateTimeZone as jest.MockedFunction<
  typeof updateTimeZone
>;

const user: User = {
  id: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  preferredTimeZone: null,
};

describe("TimeZoneSection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ user });
  });

  it("shows the detected browser time zone when no preference is saved", () => {
    render(<TimeZoneSection />);

    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(screen.getByText(detected)).toBeInTheDocument();
    expect(screen.getByText(/detected from your browser/)).toBeInTheDocument();
  });

  it("shows the saved preference instead of the detected zone", () => {
    useAuthStore.setState({
      user: { ...user, preferredTimeZone: "Europe/Berlin" },
    });
    render(<TimeZoneSection />);

    expect(screen.getByText("Europe/Berlin")).toBeInTheDocument();
    expect(
      screen.queryByText(/detected from your browser/)
    ).not.toBeInTheDocument();
  });

  it("searches, saves the selected zone and updates the stored user", async () => {
    const updated = { ...user, preferredTimeZone: "Europe/Berlin" };
    mockedUpdateTimeZone.mockResolvedValue({ ok: true, data: updated });
    const person = userEvent.setup();
    render(<TimeZoneSection />);

    await person.type(
      screen.getByLabelText("Change time zone"),
      "europe/berlin"
    );
    await person.click(
      await screen.findByRole("button", { name: "Europe/Berlin" })
    );

    expect(mockedUpdateTimeZone).toHaveBeenCalledWith({
      preferredTimeZone: "Europe/Berlin",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Time zone updated."
    );
    expect(useAuthStore.getState().user?.preferredTimeZone).toBe(
      "Europe/Berlin"
    );
  });

  it("shows the backend error when saving fails", async () => {
    mockedUpdateTimeZone.mockResolvedValue({
      ok: false,
      errors: { preferredTimeZone: "Unknown time zone" },
    });
    const person = userEvent.setup();
    render(<TimeZoneSection />);

    await person.type(screen.getByLabelText("Change time zone"), "tokyo");
    await person.click(
      await screen.findByRole("button", { name: "Asia/Tokyo" })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unknown time zone"
    );
    expect(useAuthStore.getState().user?.preferredTimeZone).toBeNull();
  });
});
