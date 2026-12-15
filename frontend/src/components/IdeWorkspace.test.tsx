import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { IdeWorkspace } from "@/components/IdeWorkspace";
import type { Problem, Submission } from "@/lib/api";
import { http, HttpResponse, server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";

const problem: Problem = {
  id: "p1",
  title: "Sum Two",
  description: "Add **two** numbers.",
  testCases: [
    { input: "1 2", expectedOutput: "3" },
    { input: "", expectedOutput: "", hidden: true },
  ],
  groupId: null,
};

const submission: Submission = {
  id: "s1",
  userId: "u1",
  userName: "Alice",
  problemId: "p1",
  testId: "t9",
  languageId: 54,
  code: "x",
  status: "Wrong Answer",
  passed: 1,
  total: 2,
  timeMs: 12,
  results: [
    { status: "Accepted", stdout: "3", stderr: null, compileOutput: null, timeMs: 5, memoryKb: 100, passed: true },
    { status: "Wrong Answer", stdout: "4", stderr: null, compileOutput: null, timeMs: 7, memoryKb: 100, passed: false },
  ],
  createdAt: "2026-01-01T00:00:00Z",
};

describe("IdeWorkspace", () => {
  it("renders description and sample", () => {
    renderWithProviders(<IdeWorkspace problem={problem} />);
    expect(screen.getByTestId("problem-title")).toHaveTextContent("Sum Two");
    expect(screen.getByText("two").tagName).toBe("STRONG");
    expect(screen.getByTestId("stdin-input")).toHaveValue("1 2");
  });

  it("runs code with custom input and shows output", async () => {
    let body: Record<string, unknown> = {};
    server.use(
      http.post("*/api/run", async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ status: "Accepted", stdout: "3\n", stderr: null, compileOutput: null, timeMs: 4, memoryKb: 900, passed: true });
      }),
    );
    renderWithProviders(<IdeWorkspace problem={problem} />);
    await userEvent.click(screen.getByTestId("run-button"));
    const panel = screen.getByTestId("result-panel");
    expect(await within(panel).findByTestId("result-stdout")).toHaveTextContent("3");
    expect(within(panel).getByTestId("result-status")).toHaveTextContent("Accepted");
    expect(body.languageId).toBe(54);
    expect(body.stdin).toBe("1 2");
    expect(typeof body.code).toBe("string");
  });

  it("submits and shows per-case results", async () => {
    let body: Record<string, unknown> = {};
    server.use(
      http.post("*/api/submit", async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(submission);
      }),
      http.get("*/api/problems/:id/submissions", () => HttpResponse.json([])),
    );
    renderWithProviders(<IdeWorkspace problem={problem} testId="t9" />);
    await userEvent.click(screen.getByTestId("submit-button"));
    expect(await screen.findByTestId("submission-passed")).toHaveTextContent("1/2 passed");
    expect(screen.getByTestId("case-result-0")).toHaveTextContent("Passed");
    expect(screen.getByTestId("case-result-1")).toHaveTextContent("Wrong Answer");
    expect(body).toMatchObject({ problemId: "p1", languageId: 54, testId: "t9" });
  });

  it("shows error on run failure", async () => {
    server.use(http.post("*/api/run", () => HttpResponse.json({ detail: "Judge unavailable" }, { status: 502 })));
    renderWithProviders(<IdeWorkspace problem={problem} />);
    await userEvent.click(screen.getByTestId("run-button"));
    expect(await screen.findByText("Judge unavailable")).toBeInTheDocument();
  });
});
