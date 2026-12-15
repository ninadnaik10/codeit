import { expect, test } from "@playwright/test";
import { apiGroupProblems, apiGroupTests, apiRegister, loginAs, setCode } from "./helpers";

test("admin builds a test, member solves it, admin reviews submission", async ({ browser }) => {
  const admin = await apiRegister("Admin Grace", "admin");
  const member = await apiRegister("Member Linus", "member");
  const suffix = Date.now();
  const groupName = `Algo Club ${suffix}`;
  const questionTitle = `Double It ${suffix}`;
  const testName = `Midterm ${suffix}`;

  // Admin: create group via UI.
  const adminCtx = await browser.newContext();
  const adminPage = await adminCtx.newPage();
  await loginAs(adminPage, admin);
  await adminPage.getByTestId("create-group-button").click();
  await adminPage.getByTestId("group-name-input").fill(groupName);
  await adminPage.getByTestId("group-description-input").fill("E2E group");
  await adminPage.getByTestId("create-group-submit").click();
  await expect(adminPage).toHaveURL(/\/groups\/[a-z0-9]{8}$/);
  await expect(adminPage.getByTestId("group-name")).toHaveText(groupName);
  await expect(adminPage.getByTestId("group-role")).toHaveText("admin");
  const groupId = (await adminPage.getByTestId("group-code").textContent())!.trim();

  // Admin: create question with a visible and a hidden testcase.
  await adminPage.getByTestId("tab-problems").click();
  await adminPage.getByTestId("create-question-button").click();
  await adminPage.getByTestId("question-title-input").fill(questionTitle);
  await adminPage.getByTestId("question-description-input").fill("Read `n`, print `2n`.");
  await adminPage.getByTestId("testcase-input-0").fill("2");
  await adminPage.getByTestId("testcase-output-0").fill("4");
  await adminPage.getByTestId("add-testcase-button").click();
  await adminPage.getByTestId("testcase-input-1").fill("21");
  await adminPage.getByTestId("testcase-output-1").fill("42");
  await adminPage.getByTestId("testcase-hidden-1").check();
  await adminPage.getByTestId("create-question-submit").click();
  const problemsList = adminPage.getByTestId("group-problems");
  await expect(problemsList).toContainText(questionTitle);
  await expect(problemsList).toContainText("2 cases");
  const problemId = (await apiGroupProblems(admin, groupId)).find((p) => p.title === questionTitle)!.id;

  // Admin: create test containing the question.
  await adminPage.getByTestId("tab-tests").click();
  await adminPage.getByTestId("create-test-button").click();
  await adminPage.getByTestId("test-name-input").fill(testName);
  await adminPage.getByTestId("test-description-input").fill("E2E test");
  await adminPage.getByTestId("test-next").click();
  await adminPage.getByTestId(`test-problem-${problemId}`).check();
  await adminPage.getByTestId("create-test-submit").click();
  await expect(adminPage.getByTestId("tests-table")).toContainText(testName);
  const testId = (await apiGroupTests(admin, groupId)).find((t) => t.name === testName)!.id;

  // Admin: test page shows question info, not a Solve button.
  await adminPage.getByTestId(`open-test-${testId}`).click();
  await expect(adminPage.getByTestId(`question-info-${problemId}`)).toContainText("1 hidden");
  await expect(adminPage.getByTestId(`solve-problem-${problemId}`)).toHaveCount(0);
  await adminPage.goBack();

  // Member: join by code, see member view, solve.
  const memberCtx = await browser.newContext();
  const memberPage = await memberCtx.newPage();
  await loginAs(memberPage, member);
  await memberPage.getByTestId("join-group-input").fill(groupId.toUpperCase());
  await memberPage.getByTestId("join-group-button").click();
  await memberPage.getByTestId(`view-group-${groupId}`).click();
  await expect(memberPage.getByTestId("group-role")).toHaveText("member");
  await expect(memberPage.getByTestId("tab-members")).toHaveCount(0);
  await expect(memberPage.getByTestId(`test-submissions-${testId}`)).toHaveCount(0);
  await memberPage.getByTestId(`open-test-${testId}`).click();
  await expect(memberPage.getByTestId("test-name")).toHaveText(testName);
  // Hidden case stripped for members.
  await expect(memberPage.getByTestId("test-problems")).toContainText("1 test cases");
  await memberPage.getByTestId(`solve-problem-${problemId}`).click();
  await expect(memberPage.getByTestId("problem-title")).toHaveText(questionTitle);
  const code = "n = int(input())\nprint(2 * n)";
  await setCode(memberPage, code);
  await memberPage.getByTestId("submit-button").click();
  await expect(memberPage.getByTestId("submission-passed")).toHaveText("2/2 passed");
  await expect(memberPage.getByTestId("result-status")).toHaveText("Accepted");

  // Admin: members list and submissions table.
  await adminPage.reload();
  await adminPage.getByTestId("tab-members").click();
  await expect(adminPage.getByTestId("members-table")).toContainText(member.email);
  await adminPage.getByTestId("tab-tests").click();
  await adminPage.getByTestId(`test-submissions-${testId}`).click();
  const table = adminPage.getByTestId("admin-submissions-table");
  await expect(table).toContainText("Member Linus");
  await expect(table).toContainText(questionTitle);
  await expect(table).toContainText("2/2");
  await table.getByRole("button", { name: "Code" }).first().click();
  await expect(adminPage.getByTestId("submission-code")).toContainText("print(2 * n)");

  await adminCtx.close();
  await memberCtx.close();
});
