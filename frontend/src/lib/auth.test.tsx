import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProtectedRoute, useAuth } from "@/lib/auth";
import { setToken } from "@/lib/api";
import { http, HttpResponse, server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";

function Secret() {
  const { user } = useAuth();
  return <div>secret for {user?.name}</div>;
}

const routes = [{ path: "/login", element: <div>login page</div> }];

describe("ProtectedRoute", () => {
  it("redirects to login without token", async () => {
    renderWithProviders(
      <ProtectedRoute>
        <Secret />
      </ProtectedRoute>,
      { route: "/secret", path: "/secret", extraRoutes: routes },
    );
    expect(await screen.findByText("login page")).toBeInTheDocument();
  });

  it("renders children with valid token", async () => {
    setToken("good");
    renderWithProviders(
      <ProtectedRoute>
        <Secret />
      </ProtectedRoute>,
      { route: "/secret", path: "/secret", extraRoutes: routes },
    );
    expect(screen.getByTestId("auth-loading")).toBeInTheDocument();
    expect(await screen.findByText("secret for Alice")).toBeInTheDocument();
  });

  it("redirects and clears token when /me fails", async () => {
    server.use(http.get("*/api/auth/me", () => HttpResponse.json({ detail: "bad" }, { status: 401 })));
    setToken("bad");
    renderWithProviders(
      <ProtectedRoute>
        <Secret />
      </ProtectedRoute>,
      { route: "/secret", path: "/secret", extraRoutes: routes },
    );
    expect(await screen.findByText("login page")).toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem("codeit_token")).toBeNull());
  });
});
