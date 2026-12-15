import { describe, expect, it } from "vitest";

import { api, ApiError, getToken, setToken, TOKEN_KEY } from "@/lib/api";
import { http, HttpResponse, server } from "@/test/server";

describe("api client", () => {
  it("sends bearer token when present", async () => {
    let auth: string | null = null;
    server.use(
      http.get("*/api/problems", ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json([]);
      }),
    );
    setToken("abc123");
    await api.listProblems();
    expect(auth).toBe("Bearer abc123");
  });

  it("omits auth header without token", async () => {
    let auth: string | null = "x";
    server.use(
      http.get("*/api/problems", ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json([]);
      }),
    );
    await api.listProblems();
    expect(auth).toBeNull();
  });

  it("sends JSON body", async () => {
    let body: unknown = null;
    server.use(
      http.post("*/api/run", async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ status: "Accepted", stdout: "1", stderr: null, compileOutput: null, timeMs: 1, memoryKb: 1, passed: true });
      }),
    );
    const r = await api.run({ languageId: 71, code: "print(1)", stdin: "" });
    expect(body).toEqual({ languageId: 71, code: "print(1)", stdin: "" });
    expect(r.stdout).toBe("1");
  });

  it("throws ApiError with detail message", async () => {
    server.use(http.post("*/api/groups/:id/join", () => HttpResponse.json({ detail: "Group not found" }, { status: 404 })));
    const err = await api.joinGroup("nope1234").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(404);
    expect((err as ApiError).message).toBe("Group not found");
  });

  it("falls back to generic message", async () => {
    server.use(http.get("*/api/problems", () => new HttpResponse(null, { status: 500 })));
    await expect(api.listProblems()).rejects.toThrow("Request failed (500)");
  });

  it("clears token on 401", async () => {
    server.use(http.get("*/api/auth/me", () => HttpResponse.json({ detail: "Unauthorized" }, { status: 401 })));
    setToken("stale");
    await expect(api.me()).rejects.toThrow("Unauthorized");
    expect(getToken()).toBeNull();
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("maps network failure", async () => {
    server.use(http.get("*/api/problems", () => HttpResponse.error()));
    await expect(api.listProblems()).rejects.toMatchObject({ status: 0 });
  });
});
