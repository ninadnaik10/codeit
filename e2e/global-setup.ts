import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MongoMemoryServer } from "mongodb-memory-server";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const backendDir = path.join(root, "backend");
const frontendDir = path.join(root, "frontend");

export const PORTS = { judge0: 2358, backend: 8000, frontend: 5173 };

async function waitFor(url: string, name: string, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`${name} did not start at ${url}`);
}

function start(name: string, cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): ChildProcess {
  const child = spawn(cmd, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
  const log = (d: Buffer) => {
    if (process.env.E2E_VERBOSE) process.stdout.write(`[${name}] ${d}`);
  };
  child.stdout?.on("data", log);
  child.stderr?.on("data", log);
  return child;
}

function kill(child: ChildProcess) {
  if (child.pid && child.exitCode === null) {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      /* already gone */
    }
  }
}

export default async function globalSetup() {
  // MongoDB ships no Debian 12 arm64 build; the Ubuntu 22.04 binary runs fine there.
  if (process.arch === "arm64" && !process.env.MONGOMS_DISTRO) process.env.MONGOMS_DISTRO = "ubuntu-22.04";
  const mongo = await MongoMemoryServer.create();
  const children: ChildProcess[] = [];
  const teardown = async () => {
    children.forEach(kill);
    await mongo.stop();
  };

  try {
    const env = {
      ...process.env,
      MONGODB_URL: mongo.getUri(),
      MONGODB_DB: "codeit_e2e",
      JWT_SECRET: "e2e-secret",
      JUDGE0_URL: `http://127.0.0.1:${PORTS.judge0}`,
      JUDGE0_TIMEOUT: "10",
      CORS_ORIGINS: `http://localhost:${PORTS.frontend}`,
      FAKE_JUDGE0_PORT: String(PORTS.judge0),
    };

    children.push(start("judge0", process.execPath, [path.join(here, "fake-judge0/server.mjs")], here, env));
    await waitFor(`http://127.0.0.1:${PORTS.judge0}/health`, "fake judge0", 15_000);

    const seed = spawnSync(path.join(backendDir, ".venv/bin/python"), ["-m", "app.seed"], { cwd: backendDir, env, encoding: "utf8" });
    if (seed.status !== 0) throw new Error(`seed failed: ${seed.stderr}`);

    children.push(
      start("backend", path.join(backendDir, ".venv/bin/uvicorn"), ["app.main:app", "--port", String(PORTS.backend)], backendDir, env),
    );
    await waitFor(`http://127.0.0.1:${PORTS.backend}/api/health`, "backend");

    children.push(
      start("frontend", path.join(frontendDir, "node_modules/.bin/vite"), ["--port", String(PORTS.frontend), "--strictPort"], frontendDir, env),
    );
    await waitFor(`http://localhost:${PORTS.frontend}/`, "frontend");
  } catch (err) {
    await teardown();
    throw err;
  }

  return teardown;
}
