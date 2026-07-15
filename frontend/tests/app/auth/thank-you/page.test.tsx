import { render, screen } from "@testing-library/react";
import ThankYouPage from "@/app/auth/thank-you/page";

// The confetti is a self-contained animation covered by its own test; mock it
// here so this test stays focused and free of animation timers.
jest.mock("@/components/auth/confetti", () => ({ Confetti: () => null }));

describe("ThankYouPage", () => {
  it("welcomes the new user and links to sign in", () => {
    render(<ThankYouPage />);

    expect(
      screen.getByRole("heading", { name: /welcome aboard/i })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute(
      "href",
      "/auth/login"
    );
  });
});
