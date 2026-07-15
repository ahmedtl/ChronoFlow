import { render, waitFor } from "@testing-library/react";
import { Confetti } from "@/components/auth/confetti";

describe("Confetti", () => {
  it("renders a burst of particles once the animation frame fires", async () => {
    const { container } = render(<Confetti />);

    // Nothing is rendered until the first frame creates the particles.
    expect(container).toBeEmptyDOMElement();

    await waitFor(() => {
      expect(container.querySelectorAll(".animate-confetti")).toHaveLength(50);
    });
  });
});
