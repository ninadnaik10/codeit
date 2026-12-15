export type Tier = "free" | "pro";

export interface User {
  id: string;
  name: string;
  email: string;
  tier: Tier;
  createdAt: string;
}

export interface TestCase {
  input: string;
  expectedOutput: string;
  hidden?: boolean;
}

export interface Problem {
  id: string;
  title: string;
  description: string;
  testCases: TestCase[];
  groupId: string | null;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  adminId: string;
  memberIds: string[];
}

export type GroupRole = "admin" | "member";
export type GroupWithRole = Group & { role: GroupRole };

export interface GroupsResponse {
  admin: Group[];
  member: Group[];
}

export interface Test {
  id: string;
  groupId: string;
  name: string;
  description: string;
  problemIds: string[];
  createdAt: string;
}

export type TestWithProblems = Test & { problems: Problem[] };

export interface CaseResult {
  status: string;
  stdout: string | null;
  stderr: string | null;
  compileOutput: string | null;
  timeMs: number | null;
  memoryKb: number | null;
  passed: boolean;
}

export interface Submission {
  id: string;
  userId: string;
  userName: string;
  problemId: string;
  testId: string | null;
  languageId: number;
  code: string;
  status: string;
  passed: number;
  total: number;
  timeMs: number | null;
  results: CaseResult[];
  createdAt: string;
}

export interface Language {
  id: number;
  name: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface CreateProblemInput {
  title: string;
  description: string;
  testCases: TestCase[];
  groupId?: string | null;
}

export interface CreateGroupInput {
  name: string;
  description: string;
}

export interface CreateTestInput {
  name: string;
  description: string;
  problemIds: string[];
}

export interface RunInput {
  languageId: number;
  code: string;
  stdin: string;
  expectedOutput?: string;
}

export interface SubmitInput {
  problemId: string;
  languageId: number;
  code: string;
  testId?: string | null;
}

export const TOKEN_KEY = "codeit_token";
export const API_BASE = "/api";

export const LANGUAGES: Language[] = [
  { id: 50, name: "C" },
  { id: 54, name: "C++" },
  { id: 62, name: "Java" },
  { id: 71, name: "Python" },
];

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function resolveUrl(path: string): string {
  const relative = `${API_BASE}${path}`;
  if (typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null") {
    return new URL(relative, window.location.origin).toString();
  }
  return relative;
}

const RETRY_STATUSES = new Set([502, 503, 504]);
export const retryConfig = { wakeTimeoutMs: 90_000 };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Render free instances sleep when idle; the proxy returns 502/503/504 until the API wakes up.
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const deadline = Date.now() + retryConfig.wakeTimeoutMs;
  for (let delay = 2000; ; delay = Math.min(delay * 1.5, 10_000)) {
    try {
      return await requestOnce<T>(method, path, body);
    } catch (err) {
      const retryable = err instanceof ApiError && (err.status === 0 || RETRY_STATUSES.has(err.status));
      if (!retryable || Date.now() + delay > deadline) throw err;
      await sleep(delay);
    }
  }
}

export function wakeServer(): void {
  void fetch(resolveUrl("/health")).catch(() => undefined);
}

async function requestOnce<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(resolveUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Network error: could not reach server");
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (data && typeof data === "object" && "detail" in data) {
      const detail = (data as { detail: unknown }).detail;
      if (typeof detail === "string") message = detail;
      else if (Array.isArray(detail) && detail.length > 0) {
        const first = detail[0] as { msg?: unknown };
        if (typeof first?.msg === "string") message = first.msg;
      }
    } else if (typeof data === "string" && data) {
      message = data;
    }
    if (res.status === 401) setToken(null);
    throw new ApiError(res.status, message);
  }

  return data as T;
}

export const api = {
  register: (input: RegisterInput) => request<AuthResponse>("POST", "/auth/register", input),
  login: (input: LoginInput) => request<AuthResponse>("POST", "/auth/login", input),
  me: () => request<User>("GET", "/auth/me"),

  languages: () => request<Language[]>("GET", "/languages"),

  listProblems: () => request<Problem[]>("GET", "/problems"),
  getProblem: (id: string) => request<Problem>("GET", `/problems/${encodeURIComponent(id)}`),
  createProblem: (input: CreateProblemInput) => request<Problem>("POST", "/problems", input),
  problemSubmissions: (id: string) =>
    request<Submission[]>("GET", `/problems/${encodeURIComponent(id)}/submissions`),

  listGroups: () => request<GroupsResponse>("GET", "/groups"),
  createGroup: (input: CreateGroupInput) => request<Group>("POST", "/groups", input),
  getGroup: (id: string) => request<GroupWithRole>("GET", `/groups/${encodeURIComponent(id)}`),
  joinGroup: (id: string) => request<Group>("POST", `/groups/${encodeURIComponent(id)}/join`),
  groupMembers: (id: string) => request<User[]>("GET", `/groups/${encodeURIComponent(id)}/members`),
  groupProblems: (id: string) => request<Problem[]>("GET", `/groups/${encodeURIComponent(id)}/problems`),

  groupTests: (id: string) => request<Test[]>("GET", `/groups/${encodeURIComponent(id)}/tests`),
  createTest: (groupId: string, input: CreateTestInput) =>
    request<Test>("POST", `/groups/${encodeURIComponent(groupId)}/tests`, input),
  getTest: (id: string) => request<TestWithProblems>("GET", `/tests/${encodeURIComponent(id)}`),
  testSubmissions: (id: string) => request<Submission[]>("GET", `/tests/${encodeURIComponent(id)}/submissions`),

  run: (input: RunInput) => request<CaseResult>("POST", "/run", input),
  submit: (input: SubmitInput) => request<Submission>("POST", "/submit", input),
};

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Something went wrong";
}
