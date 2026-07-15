import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DashboardNavbar } from "@/components/dashboard-navbar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { useNotifications } from "@/hooks/use-notifications";
import { useAuthStore } from "@/store/auth-store";
import type { Notification } from "@/types/notification";

jest.mock("@/hooks/use-notifications");

const mockedUseNotifications = useNotifications as jest.MockedFunction<
  typeof useNotifications
>;

const user = {
  id: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  preferredTimeZone: "UTC",
};

function notification(
  id: number,
  message: string,
  isRead: boolean
): Notification {
  return {
    id,
    projectId: 1,
    message,
    isRead,
    createdAt: "2026-07-06T10:00:00Z",
  };
}

function renderNavbar() {
  return render(
    <SidebarProvider>
      <DashboardNavbar />
    </SidebarProvider>
  );
}

beforeAll(() => {
  // jsdom does not implement these browser APIs used by the sidebar and Radix UI
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }),
  });
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.scrollIntoView = jest.fn();
});

describe("DashboardNavbar", () => {
  const markAsRead = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ user });
    mockedUseNotifications.mockReturnValue({
      notifications: [],
      unreadCount: 0,
      markAsRead,
    });
  });

  it("shows the live current date and time", () => {
    renderNavbar();

    expect(screen.getByText(/\d{2}:\d{2}:\d{2}/)).toBeInTheDocument();
  });

  it("shows no badge when everything is read", () => {
    renderNavbar();

    expect(
      screen.getByRole("button", { name: "Notifications" })
    ).toBeInTheDocument();
  });

  it("shows the unread count on the bell", () => {
    mockedUseNotifications.mockReturnValue({
      notifications: [
        notification(1, "first", false),
        notification(2, "second", false),
      ],
      unreadCount: 2,
      markAsRead,
    });

    renderNavbar();

    expect(
      screen.getByRole("button", { name: "Notifications (2 unread)" })
    ).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("caps the badge at 9+", () => {
    mockedUseNotifications.mockReturnValue({
      notifications: [],
      unreadCount: 12,
      markAsRead,
    });

    renderNavbar();

    expect(screen.getByText("9+")).toBeInTheDocument();
  });

  it("lists the notifications with their timestamps in the dropdown", async () => {
    const userEventInstance = userEvent.setup();
    mockedUseNotifications.mockReturnValue({
      notifications: [
        notification(1, 'You have been added to the project "SE2"', false),
      ],
      unreadCount: 1,
      markAsRead,
    });
    renderNavbar();

    await userEventInstance.click(
      screen.getByRole("button", { name: /notifications/i })
    );

    expect(
      await screen.findByText('You have been added to the project "SE2"')
    ).toBeInTheDocument();
    // The date part is locale-dependent, so assert on the time only.
    expect(screen.getByText(/10:00/)).toBeInTheDocument();
  });

  it("shows an empty state when there are no notifications", async () => {
    const userEventInstance = userEvent.setup();
    renderNavbar();

    await userEventInstance.click(
      screen.getByRole("button", { name: /notifications/i })
    );

    expect(
      await screen.findByText("No notifications yet.")
    ).toBeInTheDocument();
  });

  it("marks an unread notification as read when clicked", async () => {
    const userEventInstance = userEvent.setup();
    mockedUseNotifications.mockReturnValue({
      notifications: [notification(1, "unread one", false)],
      unreadCount: 1,
      markAsRead,
    });
    renderNavbar();

    await userEventInstance.click(
      screen.getByRole("button", { name: /notifications/i })
    );
    await userEventInstance.click(await screen.findByText("unread one"));

    expect(markAsRead).toHaveBeenCalledWith(1);
  });

  it("does not mark an already read notification again", async () => {
    const userEventInstance = userEvent.setup();
    mockedUseNotifications.mockReturnValue({
      notifications: [notification(1, "read one", true)],
      unreadCount: 0,
      markAsRead,
    });
    renderNavbar();

    await userEventInstance.click(
      screen.getByRole("button", { name: /notifications/i })
    );
    await userEventInstance.click(await screen.findByText("read one"));

    expect(markAsRead).not.toHaveBeenCalled();
  });
});
