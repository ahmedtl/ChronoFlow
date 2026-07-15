import { test, expect } from "@playwright/test";
import {
  createProject,
  loginViaUi,
  makeUser,
  registerAndLogin,
  registerViaApi,
} from "./helpers";

test.describe("Notifications", () => {
  test("sharing a project notifies the invited member", async ({
    page,
    request,
  }) => {
    const member = makeUser("notify-member");
    await registerViaApi(request, member);
    await registerAndLogin(page, request, makeUser("notify-owner"));

    const name = `Team ${Date.now()}`;
    await createProject(page, name);

    await page.getByRole("button", { name: /^share$/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email").fill(member.email);
    await dialog.getByRole("button", { name: /^share$/i }).click();
    await expect(dialog.getByText(member.email)).toBeVisible();

    // Sign in as the invited member from a clean session (drop the owner's
    // session cookie first) and check their notifications.
    await page.context().clearCookies();
    await loginViaUi(page, member);

    const bell = page.getByRole("button", { name: /notifications/i });
    await expect(bell).toBeVisible();
    await bell.click();
    await expect(
      page.getByText(`You have been added to the project "${name}"`),
    ).toBeVisible();
  });
});
