# CodeIt Modern - API Contract

Monorepo layout:
- `backend/`  FastAPI + MongoDB (motor/beanie), Python 3.12, pytest
- `frontend/` Vite + React 18 + TypeScript + Tailwind + shadcn/ui, vitest + Testing Library
- `e2e/`      Playwright (TypeScript)
- `docker-compose.yml` mongo, backend, frontend

The browser never talks to Judge0. Only the backend calls Judge0 (`JUDGE0_URL`, optional `JUDGE0_API_KEY`).
Firebase is removed. Auth is JWT (bearer) issued by the backend; passwords hashed with bcrypt.

Base URL: `/api`. All bodies JSON. Errors: `{ "detail": string }`.

## Models

```ts
User       { id, name, email, tier: "free"|"pro", createdAt }
TestCase   { input: string, expectedOutput: string, hidden?: boolean }
Problem    { id, title, description (markdown), testCases: TestCase[], groupId: string|null }  // groupId null = public practice problem
Group      { id (8-char lowercase join code), name, description, adminId, memberIds: string[] }
Test       { id, groupId, name, description, problemIds: string[], createdAt }
Submission { id, userId, userName, problemId, testId: string|null, languageId, code,
             status: string, passed: number, total: number, timeMs: number|null,
             results: CaseResult[], createdAt }
CaseResult { status: string, stdout: string|null, stderr: string|null, compileOutput: string|null,
             timeMs: number|null, memoryKb: number|null, passed: boolean }
```
Languages (Judge0 ids): 50 C, 54 C++, 62 Java, 71 Python. `GET /api/languages` returns `[{id,name}]`.

## Endpoints

Auth
- `POST /api/auth/register` {name,email,password} -> 201 {token, user}
- `POST /api/auth/login`    {email,password} -> {token, user}
- `GET  /api/auth/me` -> User

Problems
- `GET  /api/problems` -> public practice problems (no hidden test cases' content)
- `GET  /api/problems/{id}` -> Problem (hidden cases stripped unless group admin)
- `POST /api/problems` {title,description,testCases,groupId?} -> 201 Problem (groupId requires group admin)

Groups
- `GET  /api/groups` -> {admin: Group[], member: Group[]} for current user
- `POST /api/groups` {name,description} -> 201 Group
- `GET  /api/groups/{id}` -> Group & { role: "admin"|"member" } (403 if neither)
- `POST /api/groups/{id}/join` -> Group
- `GET  /api/groups/{id}/members` -> User[] (admin only)
- `GET  /api/groups/{id}/problems` -> Problem[]

Tests (exams)
- `GET  /api/groups/{id}/tests` -> Test[]
- `POST /api/groups/{id}/tests` {name,description,problemIds} -> 201 Test (admin)
- `GET  /api/tests/{id}` -> Test & { problems: Problem[] }
- `GET  /api/tests/{id}/submissions` -> Submission[] (admin)

Execution (server proxies Judge0, waits for result, base64 handled server-side)
- `POST /api/run`    {languageId, code, stdin} -> CaseResult  (custom input, no expected output)
- `POST /api/submit` {problemId, languageId, code, testId?} -> Submission (runs all test cases, persists)
- `GET  /api/problems/{id}/submissions` -> current user's Submission[]

Health: `GET /api/health` -> {status:"ok"}

Dev ports: backend 8000, frontend 5173 (Vite proxies `/api` -> 8000).
