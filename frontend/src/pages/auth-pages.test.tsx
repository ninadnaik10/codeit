import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import LoginPage from "@/pages/LoginPage";
import SignupPage from "@/pages/SignupPage";
import { http, HttpResponse, server, testUser } from "@/test/server";
import { renderWithProviders } from "@/test/utils";

const dash = [{ path: "/dashboard", element: <div>dashboard page</div> }];

describe("LoginPage", () => {
  it("shows validation errors", async () => {
    renderWithProviders(<LoginPage />, { route: "/login", path: "/login" });
    await userEvent.click(screen.getByTestId("login-submit"));
    expect(await screen.findByText("Email is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    await userEvent.type(screen.getByTestId("login-email"), "bad");
    await userEvent.click(screen.getByTestId("login-submit"));
    expect(await screen.findByText("Enter a valid email")).toBeInTheDocument();
  });

  it("logs in and stores token", async () => {
    let body: unknown;
    server.use(
      http.post("*/api/auth/login", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ token: "tok", user: testUser });
      }),
    );
    renderWithProviders(<LoginPage />, { route: "/login", path: "/login", extraRoutes: dash });
    await userEvent.type(screen.getByTestId("login-email"), "alice@example.com");
    await userEvent.type(screen.getByTestId("login-password"), "secret");
    await userEvent.click(screen.getByTestId("login-submit"));
    expect(await screen.findByText("dashboard page")).toBeInTheDocument();
    expect(body).toEqual({ email: "alice@example.com", password: "secret" });
    expect(localStorage.getItem("codeit_token")).toBe("tok");
  });

  it("shows server error", async () => {
    server.use(http.post("*/api/auth/login", () => HttpResponse.json({ detail: "Invalid credentials" }, { status: 401 })));
    renderWithProviders(<LoginPage />, { route: "/login", path: "/login" });
    await userEvent.type(screen.getByTestId("login-email"), "alice@example.com");
    await userEvent.type(screen.getByTestId("login-password"), "wrong");
    await userEvent.click(screen.getByTestId("login-submit"));
    expect(await screen.findByTestId("login-error")).toHaveTextContent("Invalid credentials");
  });
});

describe("SignupPage", () => {
  it("validates fields", async () => {
    renderWithProviders(<SignupPage />, { route: "/signup", path: "/signup" });
    await userEvent.type(screen.getByTestId("signup-password"), "short");
    await userEvent.type(screen.getByTestId("signup-confirmPassword"), "other");
    await userEvent.click(screen.getByTestId("signup-submit"));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
    expect(screen.getByText("Passwords do not match")).toBeInTheDocument();
  });

  it("registers user", async () => {
    let body: unknown;
    server.use(
      http.post("*/api/auth/register", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ token: "tok2", user: testUser }, { status: 201 });
      }),
    );
    renderWithProviders(<SignupPage />, { route: "/signup", path: "/signup", extraRoutes: dash });
    await userEvent.type(screen.getByTestId("signup-name"), "Alice");
    await userEvent.type(screen.getByTestId("signup-email"), "alice@example.com");
    await userEvent.type(screen.getByTestId("signup-password"), "password123");
    await userEvent.type(screen.getByTestId("signup-confirmPassword"), "password123");
    await userEvent.click(screen.getByTestId("signup-submit"));
    expect(await screen.findByText("dashboard page")).toBeInTheDocument();
    await waitFor(() => expect(body).toEqual({ name: "Alice", email: "alice@example.com", password: "password123" }));
  });
});
