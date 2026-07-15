import { renderHook } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { useHydrated } from "@/hooks/use-hydrated";

function Probe() {
  return <>{useHydrated() ? "client" : "server"}</>;
}

describe("useHydrated", () => {
  it("returns the server snapshot (false) when rendered on the server", () => {
    // The server render must not leak the browser's clock/time zone into the
    // HTML, so the hook reports false during SSR.
    expect(renderToStaticMarkup(<Probe />)).toBe("server");
  });

  it("returns true once mounted on the client", () => {
    const { result } = renderHook(() => useHydrated());
    expect(result.current).toBe(true);
  });
});
