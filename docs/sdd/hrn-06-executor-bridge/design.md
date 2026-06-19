# HRN-06 — Design: Executor Bridge (MCP Tool Proxy)

> Fecha: 2026-06-18

---

## Estructura de archivos

```
rmv.bridge/
  server.mjs         — servidor MCP principal, token bootstrap, HTTP en 127.0.0.1:3748
  tools/
    bash-exec.mjs    — tool bash_exec
    fs-ops.mjs       — tools fs_read, fs_write, fs_list
    git-exec.mjs     — tool git_exec
  security.mjs       — generateToken, validatePath, validateToken
  package.json       — deps propias del bridge
  README.md          — arranque y registro en entornos externos
```

---

## Implementación por archivo

### `security.mjs`

```js
import crypto from "node:crypto";
import path   from "node:path";
import fs     from "node:fs/promises";

export function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

export async function validatePath(inputPath, projectRoot) {
  const resolved = path.resolve(inputPath);
  const real     = await fs.realpath(resolved).catch(() => resolved); // ES: sigue symlinks / EN: follow symlinks
  const root     = projectRoot.endsWith(path.sep) ? projectRoot : projectRoot + path.sep;
  if (!real.startsWith(root)) {
    const err = new Error("PATH_TRAVERSAL_DENIED");
    err.code  = "PATH_TRAVERSAL_DENIED";
    throw err;
  }
  return real;
}

export function validateToken(req, expected) {
  if (req.headers["x-bridge-token"] !== expected) {
    const err = new Error("UNAUTHORIZED");
    err.code  = "UNAUTHORIZED";
    throw err;
  }
}
```

---

### `tools/bash-exec.mjs`

```js
import { spawn } from "node:child_process";

// ES: Lista blanca de binarios permitidos — comparación === estricta / EN: Strict === allowlist
export const ALLOWLIST = ["node", "npm", "npx", "git"];

export function bashExec(cmd, args = []) {
  if (!ALLOWLIST.includes(cmd)) {
    const err = new Error("COMMAND_NOT_ALLOWED");
    err.code  = "COMMAND_NOT_ALLOWED";
    throw err;
  }

  return new Promise((resolve, reject) => {
    const ac    = new AbortController();
    const timer = setTimeout(() => ac.abort(), 30_000);

    const proc = spawn(cmd, args, { shell: false, signal: ac.signal });
    let stdout = "", stderr = "";

    proc.stdout.on("data", (d) => (stdout += d));
    proc.stderr.on("data", (d) => (stderr += d));

    proc.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, exitCode });
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      if (err.name === "AbortError") {
        // ES: Timeout — SIGTERM primero, SIGKILL tras 2s / EN: Timeout — SIGTERM first, SIGKILL after 2s
        proc.kill("SIGTERM");
        setTimeout(() => proc.kill("SIGKILL"), 2_000);
        reject(Object.assign(new Error("TIMEOUT"), { code: "TIMEOUT" }));
      } else {
        reject(err);
      }
    });
  });
}
```

---

### `tools/git-exec.mjs`

```js
import { bashExec } from "./bash-exec.mjs";

// ES: Subcomandos git permitidos — config, clone y fetch externos excluidos / EN: Safe git subcommands — config, clone and external fetch excluded
export const GIT_SUBCOMMAND_ALLOWLIST = [
  "status","diff","log","add","commit","push",
  "pull","fetch","checkout","branch","merge",
  "rebase","stash","tag",
];

export function gitExec(args = []) {
  if (!GIT_SUBCOMMAND_ALLOWLIST.includes(args[0])) {
    const err = new Error("GIT_SUBCOMMAND_DENIED");
    err.code  = "GIT_SUBCOMMAND_DENIED";
    throw err;
  }
  return bashExec("git", args);
}
```

---

### `tools/fs-ops.mjs`

```js
import fs   from "node:fs/promises";
import path from "node:path";
import { validatePath } from "../security.mjs";

export async function fsRead(inputPath, projectRoot) {
  const safe = await validatePath(inputPath, projectRoot);
  return fs.readFile(safe, "utf8");
}

export async function fsWrite(inputPath, content, projectRoot) {
  const safe = await validatePath(inputPath, projectRoot);
  await fs.mkdir(path.dirname(safe), { recursive: true });
  await fs.writeFile(safe, content, "utf8");
}

export async function fsList(inputPath, projectRoot) {
  const safe = await validatePath(inputPath, projectRoot);
  return fs.readdir(safe, { withFileTypes: true });
}
```

---

### `server.mjs`

```js
import http from "node:http";
import { McpServer }        from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { z } from "zod";
import { generateToken, validateToken } from "./security.mjs";
import { bashExec }              from "./tools/bash-exec.mjs";
import { gitExec }               from "./tools/git-exec.mjs";
import { fsRead, fsWrite, fsList } from "./tools/fs-ops.mjs";

const TOKEN        = generateToken();
const HOST         = "127.0.0.1";           // ES: hardcodeado — no configurable vía env / EN: hardcoded — not env-overridable
const PORT         = Number(process.env.RMV_BRIDGE_PORT ?? 3748);
const PROJECT_ROOT = process.env.PROJECT_ROOT ?? process.cwd();

// ES: Token impreso en stderr (nunca en stdout/SSE) / EN: Token printed to stderr (never stdout/SSE)
process.stderr.write(`[rmv-bridge] token=${TOKEN}\n`);

const server = new McpServer({ name: "rmv-bridge", version: "0.1.0" });

function guarded(req, fn) {
  validateToken(req, TOKEN);
  return fn();
}

server.tool("bash_exec",
  { cmd: z.string(), args: z.array(z.string()).default([]) },
  (params, { req }) => guarded(req, () => bashExec(params.cmd, params.args))
);
server.tool("git_exec",
  { args: z.array(z.string()) },
  (params, { req }) => guarded(req, () => gitExec(params.args))
);
server.tool("fs_read",
  { path: z.string() },
  (params, { req }) => guarded(req, () => fsRead(params.path, PROJECT_ROOT))
);
server.tool("fs_write",
  { path: z.string(), content: z.string() },
  (params, { req }) => guarded(req, () => fsWrite(params.path, params.content, PROJECT_ROOT))
);
server.tool("fs_list",
  { path: z.string() },
  (params, { req }) => guarded(req, () => fsList(params.path, PROJECT_ROOT))
);

const httpServer = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200).end("OK");
    return;
  }
  const transport = new SSEServerTransport("/message", res);
  await server.connect(transport);
});

httpServer.listen(PORT, HOST, () =>
  process.stderr.write(`[rmv-bridge] listening on ${HOST}:${PORT}\n`)
);
```

---

## `package.json` del bridge

```json
{
  "name": "rmv-bridge",
  "version": "0.1.0",
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "start": "node server.mjs",
    "test":  "node --test"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "zod": "^3.23.0"
  }
}
```

---

## Esquema de tests

| Archivo | Qué cubre |
|---|---|
| `test/security.test.mjs` | `generateToken` longitud/hex; `validatePath` happy path, traversal `../`, symlink fuera de root; `validateToken` header correcto, faltante, incorrecto |
| `test/bash-exec.test.mjs` | happy path `node --version`; cmd no en allowlist → COMMAND_NOT_ALLOWED; args con `;rm -rf` no inyectan (shell:false); timeout mock |
| `test/git-exec.test.mjs` | happy path `["status"]`; subcomando `["config"]` → GIT_SUBCOMMAND_DENIED; args vacíos |
| `test/fs-ops.test.mjs` | happy path read/write/list; path traversal → PATH_TRAVERSAL_DENIED; symlink apuntando afuera |
| `test/server.test.mjs` | GET /health → 200 OK; request sin X-Bridge-Token → 401; token incorrecto → 401 |

---

## Secuencia de implementación

| # | Tarea | Archivo | Depende de |
|---|---|---|---|
| T1 | Scaffolding: dirs + package.json | `rmv.bridge/package.json` | — |
| T2 | Utilidades de seguridad | `security.mjs` | T1 |
| T3 | Tests de security | `test/security.test.mjs` | T2 |
| T4 | bash_exec + tests | `tools/bash-exec.mjs`, `test/bash-exec.test.mjs` | T2 |
| T5 | git_exec + tests | `tools/git-exec.mjs`, `test/git-exec.test.mjs` | T4 |
| T6 | fs-ops + tests | `tools/fs-ops.mjs`, `test/fs-ops.test.mjs` | T2 |
| T7 | server.mjs + health + token guard | `server.mjs`, `test/server.test.mjs` | T4, T5, T6 |
| T8 | README.md | `rmv.bridge/README.md` | T7 |
| T9 | docs/HARNESS.md + backlog.md | `docs/HARNESS.md`, `docs/sdd/backlog.md` | T8 |
| T10 | Commit + PR | branch `feat/hrn-06-executor-bridge` | T9 |

## Criterio de rollback

Si S1–S3 (CRÍTICOS) fallan en tests: no commitear. Revertir `rmv.bridge/` completo. El router no se toca — rollback es eliminar el directorio.
