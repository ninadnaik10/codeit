// Deterministic fake of the Judge0 CE API subset used by backend/app/judge0.py.
// POST /submissions?base64_encoded=true&wait=true -> final result
// GET  /submissions/{token}?base64_encoded=true&fields=* -> stored result
// Markers in source: COMPILE_ERROR -> Compilation Error (6), FAIL -> Wrong Answer (4).
// Otherwise Accepted (3); stdout echoes expected_output, or "echo:<stdin>" when absent.
import http from "node:http";
import { randomUUID } from "node:crypto";

const port = Number(process.env.FAKE_JUDGE0_PORT ?? 2358);
const store = new Map();

const dec = (v) => (v == null ? null : Buffer.from(v, "base64").toString("utf8"));
const enc = (v) => (v == null ? null : Buffer.from(v, "utf8").toString("base64"));

function judge(body) {
  const source = dec(body.source_code) ?? "";
  const stdin = dec(body.stdin) ?? "";
  const expected = dec(body.expected_output);
  const base = { token: randomUUID(), time: "0.012", memory: 1024, stderr: null, compile_output: null };
  if (source.includes("COMPILE_ERROR")) {
    return { ...base, stdout: null, time: null, compile_output: enc("main.cpp:1: error: fake compile error"), status: { id: 6, description: "Compilation Error" } };
  }
  if (source.includes("FAIL")) {
    return { ...base, stdout: enc("wrong output"), status: { id: 4, description: "Wrong Answer" } };
  }
  const stdout = expected ?? `echo:${stdin}`;
  return { ...base, stdout: enc(stdout), status: { id: 3, description: "Accepted" } };
}

function send(res, code, data) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${port}`);
  if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true });
  if (req.method === "POST" && url.pathname === "/submissions") {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      let body;
      try {
        body = JSON.parse(raw || "{}");
      } catch {
        return send(res, 400, { error: "invalid json" });
      }
      const result = judge(body);
      store.set(result.token, result);
      if (url.searchParams.get("wait") === "true") return send(res, 201, result);
      return send(res, 201, { token: result.token });
    });
    return;
  }
  const m = url.pathname.match(/^\/submissions\/([^/]+)$/);
  if (req.method === "GET" && m) {
    const r = store.get(m[1]);
    return r ? send(res, 200, r) : send(res, 404, { error: "not found" });
  }
  send(res, 404, { error: "not found" });
});

server.listen(port, "127.0.0.1", () => console.log(`fake judge0 on ${port}`));
