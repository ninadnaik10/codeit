import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { setToken, type Group } from "@/lib/api";
import DashboardPage from "@/pages/DashboardPage";
import { http, HttpResponse, server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";

const group: Group = { id: "abcd1234", name: "Algo Club", description: "d", adminId: "u2", memberIds: ["u1"] };

describe("DashboardPage", () => {
  it("joins a group by code and refreshes list", async () => {
    setToken("t");
    let joined = false;
    let joinedId = "";
    server.use(
      http.get("*/api/groups", () => HttpResponse.json({ admin: [], member: joined ? [group] : [] })),
      http.post("*/api/groups/:id/join", ({ params }) => {
        joinedId = String(params.id);
        joined = true;
        return HttpResponse.json(group);
      }),
    );
    renderWithProviders(<DashboardPage />, { route: "/dashboard", path: "/dashboard" });
    expect(await screen.findByText("You have not joined any groups.")).toBeInTheDocument();
    const button = screen.getByTestId("join-group-button");
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByTestId("join-group-input"), "ABCD1234");
    await userEvent.click(button);
    expect(await screen.findByTestId("member-groups")).toHaveTextContent("Algo Club");
    expect(joinedId).toBe("abcd1234");
    await waitFor(() => expect(screen.getByTestId("join-group-input")).toHaveValue(""));
  });

  it("shows error toast on failed join", async () => {
    setToken("t");
    server.use(http.post("*/api/groups/:id/join", () => HttpResponse.json({ detail: "Group not found" }, { status: 404 })));
    renderWithProviders(<DashboardPage />, { route: "/dashboard", path: "/dashboard" });
    await userEvent.type(await screen.findByTestId("join-group-input"), "zzzzzzzz");
    await userEvent.click(screen.getByTestId("join-group-button"));
    expect(await screen.findByText("Group not found")).toBeInTheDocument();
  });
});
