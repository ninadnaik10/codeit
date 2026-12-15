import { expect, type Page } from "@playwright/test";

export const API = "http://127.0.0.1:8000/api";
export const PASSWORD = "password123";

export interface TestUser {
  name: string;
  email: string;
  password: string;
  token: string;
  id: string;
}

let counter = 0;
export function uniqueEmail(prefix = "user"): string {
  counter += 1;
  return `${prefix}-${Date.now()}-${process.pid}-${counter}@example.com`;
}

async function call<T>(method: string, path: string, token?: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text}`);
  return (text ? JSON.parse(text) : null) as T;
}

export async function apiRegister(name: string, prefix = "user"): Promise<TestUser> {
  const email = uniqueEmail(prefix);
  const res = await call<{ token: string; user: { id: string } }>("POST", "/auth/register", undefined, {
    name,
    email,
    password: PASSWORD,
  });
  return { name, email, password: PASSWORD, token: res.token, id: res.user.id };
}

export const apiCreateGroup = (u: TestUser, name: string) =>
  call<{ id: string }>("POST", "/groups", u.token, { name, description: "e2e group" });

export const apiJoinGroup = (u: TestUser, groupId: string) => call("POST", `/groups/${groupId}/join`, u.token);

export const apiCreateProblem = (u: TestUser, body: unknown) => call<{ id: string }>("POST", "/problems", u.token, body);

export const apiCreateTest = (u: TestUser, groupId: string, body: unknown) =>
  call<{ id: string }>("POST", `/groups/${groupId}/tests`, u.token, body);

export const apiGroupProblems = (u: TestUser, groupId: string) =>
  call<{ id: string; title: string }[]>("GET", `/groups/${groupId}/problems`, u.token);

export const apiGroupTests = (u: TestUser, groupId: string) =>
  call<{ id: string; name: string }[]>("GET", `/groups/${groupId}/tests`, u.token);

/** Log in by planting the JWT in localStorage before the app boots. */
export async function loginAs(page: Page, u: TestUser, path = "/dashboard") {
  await page.addInitScript((token) => localStorage.setItem("codeit_token", token), u.token);
  await page.goto(path);
}

/** Replace CodeMirror content. */
export async function setCode(page: Page, code: string) {
  const editor = page.getByTestId("code-editor").locator(".cm-content");
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await page.keyboard.insertText(code);
  await expect(editor).toContainText(code.split("\n")[0]);
}
