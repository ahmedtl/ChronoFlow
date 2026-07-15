import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { useAuthStore } from "@/store/auth-store";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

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

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({
    user: {
      id: 1,
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      preferredTimeZone: null,
    },
  });
  global.fetch = jest.fn().mockResolvedValue({ ok: true }) as jest.Mock;
});

function renderSidebar() {
  return render(
    <SidebarProvider>
      <AppSidebar />
    </SidebarProvider>
  );
}

describe("AppSidebar", () => {
  it("shows the logged-in user's name in the footer", () => {
    renderSidebar();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
  });

  it("opens a menu with a link to the profile page", async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(screen.getByText("Ada Lovelace"));

    const profileLink = await screen.findByRole("menuitem", { name: /profile/i });
    expect(profileLink).toHaveAttribute("href", "/dashboard/profile");
  });

  it("logs the user out and redirects to the login page", async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(screen.getByText("Ada Lovelace"));
    await user.click(await screen.findByRole("menuitem", { name: /logout/i }));

    expect(global.fetch).toHaveBeenCalledWith("/api/auth/logout", {
      method: "POST",
    });
    expect(useAuthStore.getState().user).toBeNull();
    expect(push).toHaveBeenCalledWith("/auth/login");
  });
});
