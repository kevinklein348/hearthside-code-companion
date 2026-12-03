export interface SandboxResult {
  ok: boolean;
  result?: unknown;
  logs: string[];
  error?: string;
  timedOut?: boolean;
  durationMs: number;
}

export interface WorkerLike {
  onmessage: ((ev: { data: unknown }) => void) | null;
  onerror: ((ev: { message?: string }) => void) | null;
  postMessage: (data: unknown) => void;
  terminate: () => void;
}

export type WorkerFactory = (workerSource: string) => {
  worker: WorkerLike;
  cleanup: () => void;
};

export function buildWorkerSource(): string {
  return `
"use strict";
const blocked = () => { throw new Error("Netzwerk- und Speicherzugriff sind in der Sandbox blockiert."); };
try { self.fetch = blocked; } catch {}
try { self.XMLHttpRequest = blocked; } catch {}
try { self.WebSocket = blocked; } catch {}
try { self.EventSource = blocked; } catch {}
try { self.importScripts = blocked; } catch {}
try { Object.defineProperty(self, "indexedDB", { get: blocked }); } catch {}
try { Object.defineProperty(self, "caches", { get: blocked }); } catch {}

const safeFormat = (value) => {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value); } catch { return String(value); }
};

self.onmessage = async (event) => {
  const { code, args } = event.data || {};
  const logs = [];
  const sandboxConsole = {
    log: (...parts) => logs.push(parts.map(safeFormat).join(" ")),
    warn: (...parts) => logs.push("[warn] " + parts.map(safeFormat).join(" ")),
    error: (...parts) => logs.push("[error] " + parts.map(safeFormat).join(" ")),
    info: (...parts) => logs.push(parts.map(safeFormat).join(" ")),
  };
  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const fn = new AsyncFunction("args", "console", "fetch", "XMLHttpRequest", "WebSocket", "importScripts", code);
    const result = await fn(args ?? {}, sandboxConsole, blocked, blocked, blocked, blocked);
    let serialized = result;
    if (result !== undefined) {
      try { serialized = JSON.parse(JSON.stringify(result)); } catch { serialized = String(result); }
    }
    self.postMessage({ ok: true, result: serialized, logs });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({ ok: false, error: message, logs });
  }
};
`;
}

function defaultBrowserWorkerFactory(source: string): { worker: WorkerLike; cleanup: () => void } {
  const blob = new Blob([source], { type: "application/javascript" });
  const url = URL.createObjectURL(blob);
  const nativeWorker = new Worker(url);
  const adapter: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (data) => nativeWorker.postMessage(data),
    terminate: () => nativeWorker.terminate(),
  };
  nativeWorker.onmessage = (ev) => adapter.onmessage?.({ data: ev.data });
  nativeWorker.onerror = (ev) => adapter.onerror?.({ message: ev.message });
  return {
    worker: adapter,
    cleanup: () => {
      nativeWorker.terminate();
      URL.revokeObjectURL(url);
    },
  };
}

export function runSandboxedCode(
  code: string,
  args: Record<string, unknown> = {},
  timeoutMs = 3000,
  workerFactory?: WorkerFactory,
): Promise<SandboxResult> {
  const started = Date.now();
  const clampedTimeout = Math.min(10000, Math.max(50, timeoutMs));

  if (!code.trim()) {
    return Promise.resolve({
      ok: false,
      logs: [],
      error: "Kein ausführbarer Code angegeben.",
      durationMs: 0,
    });
  }

  if (!workerFactory && typeof Worker === "undefined") {
    return Promise.resolve({
      ok: false,
      logs: [],
      error: "Web Worker wird in dieser Umgebung nicht unterstützt.",
      durationMs: Date.now() - started,
    });
  }

  return new Promise<SandboxResult>((resolve) => {
    let settled = false;
    const factory = workerFactory ?? defaultBrowserWorkerFactory;
    const { worker, cleanup } = factory(buildWorkerSource());

    const finish = (outcome: SandboxResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(outcome);
    };

    const timer = setTimeout(() => {
      finish({
        ok: false,
        logs: [],
        timedOut: true,
        error: `Zeitlimit von ${clampedTimeout} ms überschritten (Endlosschleife oder zu langsam).`,
        durationMs: Date.now() - started,
      });
    }, clampedTimeout);

    worker.onmessage = (event) => {
      const payload = (event.data ?? {}) as {
        ok?: boolean;
        result?: unknown;
        logs?: string[];
        error?: string;
      };
      const base: SandboxResult = {
        ok: Boolean(payload.ok),
        logs: Array.isArray(payload.logs) ? payload.logs : [],
        durationMs: Date.now() - started,
      };
      if (payload.result !== undefined) base.result = payload.result;
      if (payload.error !== undefined) base.error = payload.error;
      finish(base);
    };

    worker.onerror = (event) => {
      finish({
        ok: false,
        logs: [],
        error: event.message || "Fehler im Sandbox-Worker.",
        durationMs: Date.now() - started,
      });
    };

    worker.postMessage({ code, args });
  });
}
