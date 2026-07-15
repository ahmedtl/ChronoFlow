import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "next-themes";

jest.mock("next-themes", () => ({ useTheme: jest.fn() }));

const mockedUseTheme = useTheme as jest.MockedFunction<typeof useTheme>;

describe("ThemeToggle", () => {
  it("switches to dark when the resolved theme is light", async () => {
    const setTheme = jest.fn();
    mockedUseTheme.mockReturnValue({ resolvedTheme: "light", setTheme } as never);
    render(<ThemeToggle />);

    await userEvent.click(screen.getByRole("button", { name: /toggle theme/i }));

    expect(setTheme).toHaveBeenCalledWith("dark");
  });

  it("switches to light when the resolved theme is dark", async () => {
    const setTheme = jest.fn();
    mockedUseTheme.mockReturnValue({ resolvedTheme: "dark", setTheme } as never);
    render(<ThemeToggle />);

    await userEvent.click(screen.getByRole("button", { name: /toggle theme/i }));

    expect(setTheme).toHaveBeenCalledWith("light");
  });
});
