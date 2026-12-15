import { expect, test } from "@playwright/test";
import { PASSWORD, uniqueEmail } from "./helpers";

test("signup, logout, login", async ({ page }) => {
  const email = uniqueEmail("auth");
  await page.goto("/signup");
  await page.getByTestId("signup-name").fill("Ada Lovelace");
  await page.getByTestId("signup-email").fill(email);
  await page.getByTestId("signup-password").fill(PASSWORD);
  await page.getByTestId("signup-confirmPassword").fill(PASSWORD);
  await page.getByTestId("signup-submit").click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("dashboard-welcome")).toHaveText("Welcome, Ada Lovelace");

  await page.getByTestId("user-menu").click();
  await page.getByTestId("logout-button").click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => localStorage.getItem("codeit_token"))).toBeNull();

  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill("wrong-password");
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("login-error")).toBeVisible();

  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-submit").click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("dashboard-welcome")).toHaveText("Welcome, Ada Lovelace");
});

test("protected route redirects to login and back", async ({ page }) => {
  const email = uniqueEmail("redirect");
  await page.request.post("/api/auth/register", { data: { name: "Redirect User", email, password: PASSWORD } });

  await page.goto("/practice");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByTestId("login-email").fill(email);
  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-submit").click();
  await expect(page).toHaveURL(/\/practice$/);
  await expect(page.getByTestId("problem-list")).toBeVisible();
});
