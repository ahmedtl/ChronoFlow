import { test, expect } from "@playwright/test";
import { makeUser, registerAndLogin } from "./helpers";

test.describe("Dashboard", () => {
  test("shows user statistics and activity after tracking time", async ({
    page,
    request,
  }) => {
    await registerAndLogin(page, request, makeUser("dash"));

    // Track a short task so the metrics are non-zero.
    await page.getByRole("link", { name: "Timer" }).click();
    const taskName = `Study ${Date.now()}`;
    await page.getByLabel("What are you working on?").fill(taskName);
    await page.getByRole("button", { name: /^start$/i }).click();
    await expect(page.getByText(/00:00:0[1-9]/)).toBeVisible();
    await page.getByRole("button", { name: /^stop$/i }).click();
    await expect(page.getByText(taskName)).toBeVisible();

    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Statistic cards.
    await expect(page.getByText("Total tracked")).toBeVisible();
    await expect(page.getByText("This week")).toBeVisible();
    await expect(page.getByText("Tracked tasks")).toBeVisible();

    // Charts and the activity section.
    await expect(page.getByText("Tracked time — last 7 days")).toBeVisible();
    await expect(page.getByText("Time by project")).toBeVisible();
    await expect(page.getByText("Activity")).toBeVisible();
  });
});
