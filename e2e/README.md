# CodeIt E2E tests (Playwright)

## Running E2E tests

Prerequisites:
- Backend venv at `../backend/.venv` with dependencies installed.
- Frontend deps installed (`cd ../frontend && npm install`).
- No Docker or local `mongod` needed.

```bash
cd e2e
npm install
npx playwright install chromium
npm test            # headless
npm run test:headed # watch in a browser
```

Set `E2E_VERBOSE=1` to stream judge0/backend/frontend logs.

## How it works

`global-setup.ts` starts, in order:
1. MongoDB via `mongodb-memory-server` (on arm64 it forces `MONGOMS_DISTRO=ubuntu-22.04`, since MongoDB ships no Debian 12 arm64 build).
2. Fake Judge0 (`fake-judge0/server.mjs`) on port 2358.
3. `python -m app.seed`, then `uvicorn app.main:app --port 8000` pointed at both.
4. Vite dev server on port 5173 (proxies `/api` to 8000).

All processes stop after the run. Ports 2358, 8000 and 5173 must be free.

### Fake Judge0

Implements `POST /submissions?base64_encoded=true&wait=true` and `GET /submissions/{token}`, as used by `backend/app/judge0.py`. Deterministic by source content:
- contains `COMPILE_ERROR`: status 6 Compilation Error with `compile_output`.
- contains `FAIL`: status 4 Wrong Answer, stdout `wrong output`.
- otherwise: status 3 Accepted; stdout echoes `expected_output`, or `echo:<stdin>` when none is given (custom run).

## Specs

- `tests/auth.spec.ts`: signup, logout, bad and good login; protected route redirect and return.
- `tests/practice.spec.ts`: practice list, search, run, submit accepted (3/3), submit failing (Wrong Answer), history; compile error output.
- `tests/groups.spec.ts`: admin creates group, question with hidden testcase, and test; member joins by code, sees member view, solves; admin sees member, submission row, and code.
- `tests/theme.spec.ts`: theme toggle persists across reload.

Setup not under test uses API helpers in `tests/helpers.ts`. Each spec registers unique `@example.com` users.
