import { test, expect } from "@playwright/test";
import {
  createProject,
  makeUser,
  registerAndLogin,
  registerViaApi,
} from "./helpers";

test.describe("Projects", () => {
  test("create a project and open its details", async ({ page, request }) => {
    await registerAndLogin(page, request, makeUser("proj"));

    const name = `Thesis ${Date.now()}`;
    await createProject(page, name);

    // Details header shows the project, and it is listed in the sidebar tree.
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Projects" }).getByText(name),
    ).toBeVisible();
  });

  test("share a project with another user", async ({ page, request }) => {
    const member = makeUser("member");
    await registerViaApi(request, member);
    await registerAndLogin(page, request, makeUser("owner"));

    const name = `Shared ${Date.now()}`;
    await createProject(page, name);

    await page.getByRole("button", { name: /^share$/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Email").fill(member.email);
    await dialog.getByRole("button", { name: /^share$/i }).click();

    // The invited member now appears in the project's member list.
    await expect(dialog.getByText(member.email)).toBeVisible();
  });
});
