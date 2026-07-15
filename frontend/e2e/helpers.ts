import { type APIRequestContext, type Page, expect } from "@playwright/test";

/** Backend base URL for direct API seeding (data setup, not UI interaction). */
export const API_URL = process.env.E2E_API_URL ?? "http://localhost:8080";

/** Meets the backend's minimum (>= 8 characters). */
export const PASSWORD = "Password123";

export interface TestUser {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

let counter = 0;

/** A user with a unique email so tests never collide on the shared database. */
export function makeUser(prefix = "user"): TestUser {
  counter += 1;
  const unique = `${Date.now().toString(36)}-${counter}-${Math.floor(
    Math.random() * 1e4,
  )}`;
  return {
    firstName: prefix.charAt(0).toUpperCase() + prefix.slice(1),
    lastName: "Tester",
    email: `${prefix}.${unique}@example.com`,
    password: PASSWORD,
  };
}

/** Seed a user straight through the REST API (used as a precondition). */
export async function registerViaApi(
  request: APIRequestContext,
  user: TestUser,
): Promise<void> {
  const response = await request.post(`${API_URL}/api/auth/register`, {
    data: {
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      password: user.password,
    },
  });
  expect(response.status(), await response.text()).toBe(201);
}

/** Register through the sign-up form (the real registration workflow). */
export async function signupViaUi(page: Page, user: TestUser): Promise<void> {
  await page.goto("/auth/signup");
  await page.getByLabel("First name").fill(user.firstName);
  await page.getByLabel("Last name").fill(user.lastName);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByLabel("Confirm password").fill(user.password);
  await page.getByRole("button", { name: /create account/i }).click();
}

/** Sign in through the login form and land on the dashboard. */
export async function loginViaUi(page: Page, user: TestUser): Promise<void> {
  await page.goto("/auth/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

/**
 * Common precondition for flows that are not themselves testing auth: seed a
 * user via the API, then sign in through the UI.
 */
export async function registerAndLogin(
  page: Page,
  request: APIRequestContext,
  user: TestUser = makeUser(),
): Promise<TestUser> {
  await registerViaApi(request, user);
  await loginViaUi(page, user);
  return user;
}

/** Go to the Projects page and create a top-level project by name. */
export async function createProject(page: Page, name: string): Promise<void> {
  await page.getByRole("link", { name: "Projects" }).click();
  await expect(page).toHaveURL(/\/dashboard\/projects$/);
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Project name").fill(name);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  // The new project opens and its details header shows the name.
  await expect(
    page.getByRole("heading", { name, level: 1 }),
  ).toBeVisible();
}
