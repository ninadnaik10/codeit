import { expect, test } from "@playwright/test";
import { apiRegister, loginAs } from "./helpers";

test("theme toggle persists across reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  const user = await apiRegister("Theme User", "theme");
  await loginAs(page, user);
  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);

  await page.getByTestId("theme-toggle").click();
  await expect(html).toHaveClass(/dark/);
  expect(await page.evaluate(() => localStorage.getItem("codeit_theme"))).toBe("dark");

  await page.reload();
  await expect(html).toHaveClass(/dark/);

  await page.getByTestId("theme-toggle").click();
  await expect(html).not.toHaveClass(/dark/);
  await page.reload();
  await expect(html).not.toHaveClass(/dark/);
});
