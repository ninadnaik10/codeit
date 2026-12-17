# CodeIt Modern

Coding practice and exam platform. Rewrite of [codeit](https://github.com/ninadnaik10/codeit).

- `frontend/`: Vite, React 18, TypeScript, Tailwind, shadcn/ui
- `backend/`: FastAPI, MongoDB (motor), JWT auth
- `e2e/`: Playwright end-to-end tests
- `CONTRACT.md`: API contract shared by frontend and backend

Only the backend talks to Judge0. The browser calls `/api/run` and `/api/submit`.

Live demo: https://codeit-modern-web-p0ok.onrender.com (Render free instance; the first request can take about 60 seconds while the server wakes up).

## Screenshots

![Screenshot 1](docs/screenshots/screenshot-1.png)

![Screenshot 2](docs/screenshots/screenshot-2.png)

![Screenshot 3](docs/screenshots/screenshot-3.png)

## Run with Docker

```bash
echo "JWT_SECRET=$(openssl rand -hex 32)" > .env
# optional: JUDGE0_URL=... and JUDGE0_API_KEY=... in .env
docker compose up --build
```

Open http://localhost:8080. The backend seeds 3 practice problems on start.

## Run locally

Backend (needs MongoDB):

```bash
cd backend
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -e '.[dev]'
cp .env.example .env
.venv/bin/python -m app.seed
.venv/bin/uvicorn app.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173, proxies /api to :8000
```

## Tests

```bash
(cd backend && .venv/bin/python -m pytest -q)
(cd frontend && npm run typecheck && npm run lint && npm test -- --run)
(cd e2e && npm test)
```

E2E tests start an in-memory MongoDB and a fake Judge0 server. See `e2e/README.md`.
