import { render } from "@testing-library/react";
import Home from "@/app/page";

describe("Home page", () => {
  it("renders nothing (routing is handled by middleware/layout)", () => {
    const { container } = render(<Home />);

    expect(container).toBeEmptyDOMElement();
  });
});
