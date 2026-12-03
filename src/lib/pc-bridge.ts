import type { AgentSettings } from "./settings";

export interface PcBridgeHealth {
  ok: boolean;
  platform?: string;
  cwd?: string;
  error?: string;
}

export async function checkPcBridge(url: string, token: string): Promise<PcBridgeHealth> {
  const base = url.trim().replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}/health`, {
      headers: token.trim() ? { Authorization: `Bearer ${token.trim()}` } : {},
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as { platform?: string; cwd?: string };
    const out: PcBridgeHealth = { ok: true };
    if (data.platform) out.platform = data.platform;
    if (data.cwd) out.cwd = data.cwd;
    return out;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "PC-Brücke nicht erreichbar.",
    };
  }
}

export async function callPcBridge<T = unknown>(
  settings: AgentSettings,
  endpoint: string,
  body: Record<string, unknown>,
): Promise<T> {
  if (!settings.pcBridgeEnabled) {
    throw new Error("Die lokale PC-Brücke ist in den Einstellungen deaktiviert.");
  }
  if (!settings.pcBridgeToken.trim()) {
    throw new Error("Bitte setze zuerst ein Zugangs-Token für die PC-Brücke in den Einstellungen.");
  }
  const base = settings.pcBridgeUrl.trim().replace(/\/+$/, "");
  const res = await fetch(`${base}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.pcBridgeToken.trim()}`,
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg = typeof data["error"] === "string" ? data["error"] : `HTTP ${res.status}`;
    throw new Error(`PC-Brücke Fehler: ${msg}`);
  }
  return data as T;
}

export function generatePcBridgeScript(token: string, port = 11435): string {
  const safeToken = token.trim() || "HIER_DEIN_GEHEIMES_TOKEN_EINTRAGEN";
  return `#!/usr/bin/env node
// Nodus Lokale PC-Brücke – läuft ausschließlich auf 127.0.0.1:${port}
// Starten mit: node nodus-bridge.mjs
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { exec } from "node:child_process";
import { promisify } from "node:util";

const execAsync = promisify(exec);
const PORT = Number(process.env.NODUS_PORT || ${port});
const TOKEN = process.env.NODUS_TOKEN || ${JSON.stringify(safeToken)};
const WORK_DIR = process.cwd();

function send(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const auth = req.headers.authorization || "";
  if (auth !== "Bearer " + TOKEN) {
    return send(res, 401, { error: "Ungültiges Token." });
  }

  try {
    if (req.method === "GET" && req.url === "/health") {
      return send(res, 200, { ok: true, platform: process.platform, cwd: WORK_DIR });
    }
    const body = await readBody(req);

    if (req.url === "/run") {
      const command = String(body.command || "").trim();
      if (!command) return send(res, 400, { error: "Befehl fehlt." });
      const cwd = body.cwd ? path.resolve(WORK_DIR, String(body.cwd)) : WORK_DIR;
      const { stdout, stderr } = await execAsync(command, { cwd, timeout: 30000, maxBuffer: 1024 * 1024 });
      return send(res, 200, { stdout: stdout.slice(0, 12000), stderr: stderr.slice(0, 4000) });
    }

    if (req.url === "/read") {
      const target = path.resolve(WORK_DIR, String(body.path || ""));
      const content = await fs.readFile(target, "utf8");
      return send(res, 200, { path: target, content: content.slice(0, 20000) });
    }

    if (req.url === "/write") {
      const target = path.resolve(WORK_DIR, String(body.path || ""));
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, String(body.content ?? ""), "utf8");
      return send(res, 200, { written: true, path: target });
    }

    if (req.url === "/list") {
      const target = path.resolve(WORK_DIR, String(body.path || "."));
      const entries = await fs.readdir(target, { withFileTypes: true });
      return send(res, 200, {
        path: target,
        entries: entries.map((e) => ({ name: e.name, type: e.isDirectory() ? "dir" : "file" })),
      });
    }

    return send(res, 404, { error: "Unbekannter Endpunkt." });
  } catch (err) {
    return send(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(\`Nodus PC-Brücke aktiv auf http://127.0.0.1:\${PORT} (Ordner: \${WORK_DIR})\`);
});
`;
}

export function downloadPcBridgeScript(token: string): void {
  const source = generatePcBridgeScript(token);
  const blob = new Blob([source], { type: "text/javascript;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "nodus-bridge.mjs";
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
