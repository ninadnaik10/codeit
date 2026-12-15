import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import type { User } from "@/lib/api";

export const testUser: User = {
  id: "u1",
  name: "Alice",
  email: "alice@example.com",
  tier: "free",
  createdAt: "2026-01-01T00:00:00Z",
};

export const defaultHandlers = [
  http.get("*/api/auth/me", () => HttpResponse.json(testUser)),
  http.get("*/api/groups", () => HttpResponse.json({ admin: [], member: [] })),
  http.get("*/api/problems", () => HttpResponse.json([])),
];

export const server = setupServer(...defaultHandlers);
export { http, HttpResponse };
