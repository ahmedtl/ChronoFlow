import { test, expect } from "@playwright/test";
import { loginViaUi, makeUser, signupViaUi } from "./helpers";

test.describe("Authentication", () => {
  test("a new user can register and then log in", async ({ page }) => {
    const user = makeUser("auth");

    await signupViaUi(page, user);
    await expect(page).toHaveURL(/\/auth\/thank-you/);
    await expect(
      page.getByRole("heading", { name: /welcome aboard/i }),
    ).toBeVisible();

    await loginViaUi(page, user);
    await expect(page.getByText("Total tracked")).toBeVisible();
  });

  test("login is rejected for unknown credentials", async ({ page }) => {
    await page.goto("/auth/login");
    await page.getByLabel("Email").fill("nobody-" + Date.now() + "@example.com");
    await page.getByLabel("Password", { exact: true }).fill("Password123");
    await page.getByRole("button", { name: /^sign in$/i }).click();

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login/);
  });
});
