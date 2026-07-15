import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@/components/theme-provider";

describe("ThemeProvider", () => {
  it("renders its children within the next-themes provider", () => {
    render(
      <ThemeProvider attribute="class" defaultTheme="light">
        <span>themed content</span>
      </ThemeProvider>
    );

    expect(screen.getByText("themed content")).toBeInTheDocument();
  });
});
