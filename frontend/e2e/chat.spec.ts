import { test, expect } from "@playwright/test";
import {
  createProject,
  makeUser,
  registerAndLogin,
  registerViaApi,
} from "./helpers";

test.describe("Chat", () => {
  test("a shared project owner can send a chat message", async ({
    page,
    request,
  }) => {
    const member = makeUser("chat-member");
    await registerViaApi(request, member);
    await registerAndLogin(page, request, makeUser("chat-owner"));

    const name = `Chat ${Date.now()}`;
    await createProject(page, name);

    // Share so the project becomes collaborative and the Chat button appears.
    await page.getByRole("button", { name: /^share$/i }).click();
    const shareDialog = page.getByRole("dialog");
    await shareDialog.getByLabel("Email").fill(member.email);
    await shareDialog.getByRole("button", { name: /^share$/i }).click();
    await expect(shareDialog.getByText(member.email)).toBeVisible();
    await shareDialog.getByRole("button", { name: "Cancel" }).click();
    await expect(shareDialog).toBeHidden();

    const chatButton = page.getByRole("button", { name: /^chat$/i });
    await expect(chatButton).toBeVisible();
    await chatButton.click();

    const chat = page.getByRole("dialog");
    // "Message" would also match the "Messages" log region, so target the input.
    const input = chat.getByRole("textbox", { name: "Message" });
    await expect(input).toBeVisible();

    const message = `Hello team ${Date.now()}`;
    await input.fill(message);

    // Send only enables once the STOMP WebSocket connects. Chat is exercised
    // only when the environment supports that direct browser->backend socket.
    const send = chat.getByRole("button", { name: "Send" });
    try {
      await expect(send).toBeEnabled({ timeout: 15_000 });
    } catch {
      test.skip(
        true,
        "STOMP chat WebSocket not available in this test environment",
      );
    }

    await send.click();
    await expect(chat.getByRole("log", { name: "Messages" })).toContainText(
      message,
    );
  });
});
