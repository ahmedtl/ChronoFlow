import { test, expect } from "@playwright/test";
import { makeUser, registerAndLogin } from "./helpers";

test.describe("Tasks & timer", () => {
  test("start and stop a timer and see the tracked entry", async ({
    page,
    request,
  }) => {
    await registerAndLogin(page, request, makeUser("timer"));

    await page.getByRole("link", { name: "Timer" }).click();
    await expect(page).toHaveURL(/\/dashboard\/timer/);

    const taskName = `Focus ${Date.now()}`;
    await page.getByLabel("What are you working on?").fill(taskName);
    await page.getByRole("button", { name: /^start$/i }).click();

    // While running, the Stop button shows and the elapsed time counts up.
    const stop = page.getByRole("button", { name: /^stop$/i });
    await expect(stop).toBeVisible();
    await expect(page.getByText(/00:00:0[1-9]/)).toBeVisible();

    await stop.click();

    // The finished entry is listed for today and the timer is idle again.
    await expect(page.getByText(taskName)).toBeVisible();
    await expect(page.getByRole("button", { name: /^start$/i })).toBeVisible();
  });
});
