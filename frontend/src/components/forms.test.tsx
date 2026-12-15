import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CreateGroupForm } from "@/components/CreateGroupForm";
import { CreateQuestionForm } from "@/components/CreateQuestionForm";
import { CreateTestForm } from "@/components/CreateTestForm";
import { http, HttpResponse, server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";

describe("CreateGroupForm", () => {
  it("requires a name", async () => {
    renderWithProviders(<CreateGroupForm />);
    await userEvent.click(screen.getByTestId("create-group-submit"));
    expect(await screen.findByText("Group name is required")).toBeInTheDocument();
  });

  it("creates group", async () => {
    let body: unknown;
    server.use(
      http.post("*/api/groups", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "newgrp01", name: "G1", description: "desc", adminId: "u1", memberIds: [] }, { status: 201 });
      }),
    );
    const onCreated = vi.fn();
    renderWithProviders(<CreateGroupForm onCreated={onCreated} />);
    await userEvent.type(screen.getByTestId("group-name-input"), "G1");
    await userEvent.type(screen.getByTestId("group-description-input"), "desc");
    await userEvent.click(screen.getByTestId("create-group-submit"));
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: "newgrp01" })));
    expect(body).toEqual({ name: "G1", description: "desc" });
  });
});

describe("CreateQuestionForm", () => {
  it("validates required fields", async () => {
    renderWithProviders(<CreateQuestionForm groupId="g1" />);
    await userEvent.click(screen.getByTestId("create-question-submit"));
    expect(await screen.findByText("Title is required")).toBeInTheDocument();
    expect(screen.getByText("Description is required")).toBeInTheDocument();
    expect(screen.getByText("Expected output is required")).toBeInTheDocument();
  });

  it("creates question with multiple test cases", async () => {
    let body: unknown;
    server.use(
      http.post("*/api/problems", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "p9", title: "Q", description: "D", testCases: [], groupId: "g1" }, { status: 201 });
      }),
    );
    const onCreated = vi.fn();
    renderWithProviders(<CreateQuestionForm groupId="g1" onCreated={onCreated} />);
    await userEvent.type(screen.getByTestId("question-title-input"), "Q");
    await userEvent.type(screen.getByTestId("question-description-input"), "D");
    await userEvent.type(screen.getByTestId("testcase-input-0"), "1 2");
    await userEvent.type(screen.getByTestId("testcase-output-0"), "3");
    await userEvent.click(screen.getByTestId("add-testcase-button"));
    await userEvent.type(screen.getByTestId("testcase-input-1"), "5 5");
    await userEvent.type(screen.getByTestId("testcase-output-1"), "10");
    await userEvent.click(screen.getByTestId("testcase-hidden-1"));
    await userEvent.click(screen.getByTestId("create-question-submit"));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(body).toEqual({
      title: "Q",
      description: "D",
      groupId: "g1",
      testCases: [
        { input: "1 2", expectedOutput: "3", hidden: false },
        { input: "5 5", expectedOutput: "10", hidden: true },
      ],
    });
  });

  it("loads test cases from an uploaded file", async () => {
    renderWithProviders(<CreateQuestionForm groupId="g1" />);
    const file = new File(
      [JSON.stringify([{ input: "1", expectedOutput: "2" }, { input: "3", expectedOutput: "6", hidden: true }])],
      "cases.json",
      { type: "application/json" },
    );
    await userEvent.upload(screen.getByTestId("testcase-file-input"), file);
    await waitFor(() => expect(screen.getByTestId("testcase-output-1")).toHaveValue("6"));
    expect(screen.getByTestId("testcase-input-0")).toHaveValue("1");
    expect(screen.getByTestId("testcase-hidden-1")).toBeChecked();
  });
});

describe("CreateTestForm", () => {
  it("goes through details then question selection", async () => {
    let body: unknown;
    server.use(
      http.get("*/api/groups/g1/problems", () =>
        HttpResponse.json([{ id: "p1", title: "P1", description: "d", testCases: [], groupId: "g1" }]),
      ),
      http.get("*/api/problems", () => HttpResponse.json([])),
      http.post("*/api/groups/g1/tests", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          { id: "t1", groupId: "g1", name: "T", description: "", problemIds: ["p1"], createdAt: new Date().toISOString() },
          { status: 201 },
        );
      }),
    );
    const onCreated = vi.fn();
    renderWithProviders(<CreateTestForm groupId="g1" onCreated={onCreated} />);
    await userEvent.click(screen.getByTestId("test-next"));
    expect(await screen.findByText("Test name is required")).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("test-name-input"), "T");
    await userEvent.click(screen.getByTestId("test-next"));
    expect(await screen.findByTestId("test-step-2")).toBeInTheDocument();
    expect(screen.getByTestId("create-test-submit")).toBeDisabled();
    await userEvent.click(await screen.findByTestId("test-problem-p1"));
    await userEvent.click(screen.getByTestId("create-test-submit"));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(body).toEqual({ name: "T", description: "", problemIds: ["p1"] });
  });
});
