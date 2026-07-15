import "@testing-library/jest-dom";

// jsdom does not implement matchMedia; next-themes (and other media-query aware
// components) call it on mount. Provide a no-op stub so they render in tests.
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}
