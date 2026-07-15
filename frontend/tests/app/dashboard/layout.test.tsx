import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DashboardLayout from "@/app/dashboard/layout";
import { useAuthStore } from "@/store/auth-store";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

jest.mock("@/hooks/use-notifications", () => ({
  useNotifications: () => ({
    notifications: [],
    unreadCount: 0,
    markAsRead: jest.fn(),
  }),
}));

const user = {
  id: 1,
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  preferredTimeZone: null,
};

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

describe("DashboardLayout", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ user });
    global.fetch = jest.fn().mockResolvedValue({ ok: true });
  });

  it("renders the sidebar and children", () => {
    render(
      <DashboardLayout>
        <div>dashboard content</div>
      </DashboardLayout>
    );

    expect(screen.getByText("dashboard content")).toBeInTheDocument();
    expect(screen.getByText("John Doe")).toBeInTheDocument();
  });

  it("clears the auth cookie/state and redirects to login on logout", async () => {
    const userEventInstance = userEvent.setup();
    render(
      <DashboardLayout>
        <div>dashboard content</div>
      </DashboardLayout>
    );

    await userEventInstance.click(screen.getByText("John Doe"));
    await userEventInstance.click(
      await screen.findByRole("menuitem", { name: /logout/i })
    );

    expect(global.fetch).toHaveBeenCalledWith("/api/auth/logout", { method: "POST" });
    expect(useAuthStore.getState().user).toBeNull();
    expect(push).toHaveBeenCalledWith("/auth/login");
  });
});
