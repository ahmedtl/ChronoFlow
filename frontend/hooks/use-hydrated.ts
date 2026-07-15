"use client";

import * as React from "react";

const subscribe = () => () => {};

/** True only after the component has hydrated on the client. Use it to gate
 * rendering of values that differ between the server and the browser (the
 * current time, the resolved time zone) so the first client render matches the
 * server HTML and React does not report a hydration mismatch. */
export function useHydrated(): boolean {
  return React.useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
