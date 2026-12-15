import { expect, test } from "@playwright/test";
import { apiRegister, loginAs, setCode } from "./helpers";

test("practice: run, submit accepted, submit failing", async ({ page }) => {
  const user = await apiRegister("Practice User", "practice");
  await loginAs(page, user, "/dashboard");

  await page.getByTestId("nav-practice").click();
  await expect(page.getByTestId("problem-card-sum-two-numbers")).toBeVisible();
  await page.getByTestId("problem-search").fill("sum");
  await expect(page.getByTestId("problem-card-reverse-string")).toHaveCount(0);
  await page.getByTestId("practice-problem-sum-two-numbers").click();

  await expect(page).toHaveURL(/\/practice\/sum-two-numbers$/);
  await expect(page.getByTestId("problem-title")).toHaveText("Sum of Two Numbers");
  await expect(page.getByTestId("stdin-input")).toHaveValue("1 2");

  await setCode(page, "int main() { return 0; }");
  await page.getByTestId("run-button").click();
  const panel = page.getByTestId("result-panel");
  await expect(panel.getByTestId("result-status")).toHaveText("Accepted");
  await expect(panel.getByTestId("result-stdout")).toHaveText("3");

  await page.getByTestId("submit-button").click();
  await expect(panel.getByTestId("result-status")).toHaveText("Accepted");
  await expect(panel.getByTestId("submission-passed")).toHaveText("3/3 passed");

  await setCode(page, "int main() { return 0; } // FAIL");
  await page.getByTestId("submit-button").click();
  await expect(panel.getByTestId("result-status")).toHaveText("Wrong Answer");
  await expect(panel.getByTestId("submission-passed")).toHaveText("0/3 passed");

  await page.getByTestId("submissions-tab").click();
  await expect(page.getByTestId("submission-history").locator("li")).toHaveCount(2);
});

test("practice: compile error shows compiler output", async ({ page }) => {
  const user = await apiRegister("Compile User", "compile");
  await loginAs(page, user, "/practice/reverse-string");
  await setCode(page, "COMPILE_ERROR");
  await page.getByTestId("run-button").click();
  const panel = page.getByTestId("result-panel");
  await expect(panel.getByTestId("result-status")).toHaveText("Compilation Error");
  await expect(panel.getByTestId("result-compile-output")).toContainText("fake compile error");
});
