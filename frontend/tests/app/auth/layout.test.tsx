import { render, screen } from "@testing-library/react";
import AuthLayout from "@/app/auth/layout";

// ThemeToggle (rendered by the layout) reads next-themes; stub it so the
// layout renders without a ThemeProvider wrapper.
jest.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: jest.fn() }),
}));

describe("AuthLayout", () => {
  it("renders the marketing panel and the page content", () => {
    render(
      <AuthLayout>
        <div>login form</div>
      </AuthLayout>
    );

    expect(screen.getByText("login form")).toBeInTheDocument();
    expect(screen.getByText(/Michael Brown/)).toBeInTheDocument();
    expect(screen.getByText("Projects managed")).toBeInTheDocument();
  });
});
