import { evaluateExpression } from "./calculator";
import { createId, getDb, notifyDataChanged, type SkillRecord } from "./db";
import { fetchOllamaEmbedding } from "./documents";
import type { ToolDefinition } from "./llm";
import { callPcBridge } from "./pc-bridge";
import { runSandboxedCode } from "./sandbox";
import { searchBM25 } from "./search";
import type { AgentSettings } from "./settings";

export interface ToolExecutionContext {
  threadId: string;
  settings: AgentSettings;
}

export function getBuiltInToolDefinitions(): ToolDefinition[] {
  return [
    {
      type: "function",
      function: {
        name: "calculate",
        description:
          "Berechnet mathematische Ausdrücke sicher (+, -, *, /, ^, %, sqrt, sin, cos, round, pow, min, max, pi, e).",
        parameters: {
          type: "object",
          properties: {
            expression: {
              type: "string",
              description: "Mathematischer Ausdruck, z. B. '(12 + 8) * 3.5'",
            },
          },
          required: ["expression"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "get_datetime",
        description: "Gibt aktuelles Datum, Uhrzeit, Wochentag und Zeitzone zurück.",
        parameters: { type: "object", properties: {} },
      },
    },
    {
      type: "function",
      function: {
        name: "remember",
        description:
          "Speichert einen wichtigen Fakt über den Nutzer dauerhaft im lokalen Gedächtnis.",
        parameters: {
          type: "object",
          properties: {
            content: { type: "string", description: "Der zu merkende Fakt in einem klaren Satz." },
            tags: {
              type: "array",
              items: { type: "string" },
              description: "Optionale Stichwörter.",
            },
            importance: { type: "number", description: "Wichtigkeit von 1 bis 5 (Standard 3)." },
          },
          required: ["content"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "recall",
        description: "Durchsucht das lokale Gedächtnis nach passenden Fakten über den Nutzer.",
        parameters: {
          type: "object",
          properties: {
            query: { type: "string", description: "Suchbegriff oder Thema." },
            limit: { type: "number", description: "Maximale Trefferanzahl (Standard 5)." },
          },
          required: ["query"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "forget",
        description:
          "Löscht einen gespeicherten Fakt aus dem Gedächtnis anhand von ID oder Suchtext.",
        parameters: {
          type: "object",
          properties: {
            id: { type: "string", description: "Optionale ID des Fakts." },
            query: { type: "string", description: "Suchtext, falls ID unbekannt." },
          },
        },
      },
    },
    {
      type: "function",
      function: {
        name: "search_documents",
        description:
          "Durchsucht lokal hochgeladene PDF-, Text- und Markdown-Dokumente und liefert Fundstellen mit Dateinamen.",
        parameters: {
          type: "object",
          properties: {
            query: { type: "string", description: "Suchanfrage für die Dokumente." },
            limit: { type: "number", description: "Anzahl Fundstellen (Standard 4)." },
          },
          required: ["query"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "save_note",
        description: "Speichert eine lokale Notiz.",
        parameters: {
          type: "object",
          properties: {
            title: { type: "string", description: "Titel der Notiz." },
            content: { type: "string", description: "Inhalt der Notiz." },
          },
          required: ["title", "content"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "list_notes",
        description: "Listet alle lokal gespeicherten Notizen auf.",
        parameters: { type: "object", properties: {} },
      },
    },
    {
      type: "function",
      function: {
        name: "add_task",
        description: "Fügt eine neue Aufgabe zur lokalen Aufgabenliste hinzu.",
        parameters: {
          type: "object",
          properties: { title: { type: "string", description: "Beschreibung der Aufgabe." } },
          required: ["title"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "list_tasks",
        description: "Zeigt alle Aufgaben (offen und erledigt).",
        parameters: { type: "object", properties: {} },
      },
    },
    {
      type: "function",
      function: {
        name: "toggle_task",
        description: "Markiert eine Aufgabe anhand ihrer ID als erledigt oder offen.",
        parameters: {
          type: "object",
          properties: { id: { type: "string", description: "ID der Aufgabe." } },
          required: ["id"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "fetch_webpage",
        description:
          "Ruft den Text einer öffentlichen Webseite ab (sofern die Webseite CORS erlaubt).",
        parameters: {
          type: "object",
          properties: { url: { type: "string", description: "Vollständige https://-URL." } },
          required: ["url"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "run_code",
        description:
          "Führt JavaScript-Code abgeschottet im Browser-Worker mit 3s-Zeitlimit aus. Gibt console.log-Ausgaben und den Rückgabewert zurück.",
        parameters: {
          type: "object",
          properties: {
            code: {
              type: "string",
              description: "JavaScript-Funktionskörper (kann return verwenden).",
            },
          },
          required: ["code"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "write_file",
        description:
          "Erstellt oder aktualisiert eine Datei im Projekt-Arbeitsbereich dieses Chats (z. B. Roblox Lua-Skripte wie ServerScriptService/GameManager.server.lua). Nutzer können alle Dateien als ZIP laden.",
        parameters: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Dateipfad, z. B. 'ServerScriptService/Coins.server.lua'.",
            },
            content: { type: "string", description: "Vollständiger Dateiinhalt." },
            language: {
              type: "string",
              description: "Programmiersprache, z. B. 'lua', 'ts', 'json'.",
            },
          },
          required: ["path", "content"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "list_files",
        description: "Listet alle Dateien im Projekt-Arbeitsbereich dieses Chats auf.",
        parameters: { type: "object", properties: {} },
      },
    },
    {
      type: "function",
      function: {
        name: "read_file",
        description: "Liest den Inhalt einer Datei aus dem Projekt-Arbeitsbereich dieses Chats.",
        parameters: {
          type: "object",
          properties: { path: { type: "string", description: "Dateipfad." } },
          required: ["path"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "create_skill",
        description:
          "Bringt dem Agenten eine neue wiederverwendbare Fähigkeit bei. Der JavaScript-Code erhält das Objekt 'args', wird sofort in der Sandbox getestet und danach lokal gespeichert.",
        parameters: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description:
                "Eindeutiger Kurzname (Kleinbuchstaben/Unterstriche, z. B. 'waehrung_umrechnen').",
            },
            description: { type: "string", description: "Wofür die Fähigkeit gedacht ist." },
            parameters_json: { type: "string", description: "Optionales JSON-Schema für args." },
            code: {
              type: "string",
              description: "JavaScript-Funktionskörper mit Zugriff auf 'args' und 'return'.",
            },
            test_args: {
              type: "object",
              description: "Optionale Test-Argumente zur sofortigen Prüfung.",
            },
          },
          required: ["name", "description", "code"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "run_skill",
        description: "Führt eine zuvor gelernte Fähigkeit anhand ihres Namens in der Sandbox aus.",
        parameters: {
          type: "object",
          properties: {
            name: { type: "string", description: "Name der gespeicherten Fähigkeit." },
            args: { type: "object", description: "Argumente für die Fähigkeit." },
          },
          required: ["name"],
        },
      },
    },
  ];
}

export function buildAllToolDefinitions(skills: SkillRecord[]): ToolDefinition[] {
  return buildToolDefinitionsForSettings(skills, false);
}

export function getPcBridgeToolDefinitions(): ToolDefinition[] {
  return [
    {
      type: "function",
      function: {
        name: "pc_run_command",
        description:
          "Führt einen Terminal-Befehl auf dem PC des Nutzers über die lokale PC-Brücke aus (z. B. Programme starten, Git, Python/PyAutoGUI, Build-Tools).",
        parameters: {
          type: "object",
          properties: {
            command: { type: "string", description: "Auszuführender Befehl." },
            cwd: { type: "string", description: "Optionaler Unterordner." },
          },
          required: ["command"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "pc_list_dir",
        description:
          "Listet Dateien und Ordner auf dem PC des Nutzers über die lokale PC-Brücke auf.",
        parameters: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Relativer oder absoluter Ordnerpfad (Standard '.').",
            },
          },
        },
      },
    },
    {
      type: "function",
      function: {
        name: "pc_read_file",
        description: "Liest eine Datei direkt vom PC des Nutzers über die lokale PC-Brücke.",
        parameters: {
          type: "object",
          properties: { path: { type: "string", description: "Dateipfad auf dem PC." } },
          required: ["path"],
        },
      },
    },
    {
      type: "function",
      function: {
        name: "pc_write_file",
        description:
          "Schreibt oder erstellt eine echte Datei direkt auf dem PC des Nutzers über die lokale PC-Brücke.",
        parameters: {
          type: "object",
          properties: {
            path: { type: "string", description: "Ziel-Dateipfad auf dem PC." },
            content: { type: "string", description: "Dateiinhalt." },
          },
          required: ["path", "content"],
        },
      },
    },
  ];
}

export function buildToolDefinitionsForSettings(
  skills: SkillRecord[],
  includePcBridge: boolean,
): ToolDefinition[] {
  const base = includePcBridge
    ? [...getBuiltInToolDefinitions(), ...getPcBridgeToolDefinitions()]
    : getBuiltInToolDefinitions();
  const dynamicSkills: ToolDefinition[] = skills
    .filter((s) => s.enabled)
    .map((skill) => {
      let parameters: Record<string, unknown> = { type: "object", properties: {} };
      try {
        const parsed = JSON.parse(skill.parametersJson) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          parameters = parsed as Record<string, unknown>;
        }
      } catch {
        // keep default empty object schema
      }
      return {
        type: "function",
        function: {
          name: `skill_${skill.name}`,
          description: `[Gelernte Fähigkeit] ${skill.description}`,
          parameters,
        },
      };
    });
  return [...base, ...dynamicSkills];
}

function strArg(args: Record<string, unknown>, key: string): string {
  const val = args[key];
  return typeof val === "string" ? val : "";
}

function numArg(args: Record<string, unknown>, key: string, fallback: number): number {
  const val = args[key];
  return typeof val === "number" && Number.isFinite(val) ? val : fallback;
}

export async function executeAgentTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext,
): Promise<unknown> {
  const db = getDb();

  if (toolName.startsWith("skill_")) {
    const skillName = toolName.slice("skill_".length);
    const skill = await db.skills.where("name").equals(skillName).first();
    if (!skill) throw new Error(`Fähigkeit „${skillName}“ nicht gefunden.`);
    if (!skill.enabled) throw new Error(`Fähigkeit „${skillName}“ ist deaktiviert.`);
    const outcome = await runSandboxedCode(skill.code, args, 3000);
    if (!outcome.ok) throw new Error(outcome.error || "Fehler beim Ausführen der Fähigkeit.");
    return outcome;
  }

  switch (toolName) {
    case "calculate": {
      const expression = strArg(args, "expression");
      const value = evaluateExpression(expression);
      return { expression, result: value };
    }

    case "get_datetime": {
      const now = new Date();
      return {
        iso: now.toISOString(),
        local: now.toLocaleString("de-DE", { dateStyle: "full", timeStyle: "medium" }),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };
    }

    case "remember": {
      const content = strArg(args, "content").trim();
      if (!content) throw new Error("Inhalt für das Gedächtnis fehlt.");
      const tagsRaw = args["tags"];
      const tags = Array.isArray(tagsRaw)
        ? tagsRaw
            .filter((t): t is string => typeof t === "string")
            .map((t) => t.trim())
            .filter(Boolean)
        : [];
      const importance = Math.min(5, Math.max(1, Math.round(numArg(args, "importance", 3))));
      const now = Date.now();
      const record = {
        id: createId("mem"),
        content,
        tags,
        importance,
        createdAt: now,
        updatedAt: now,
      };
      await db.memories.put(record);
      notifyDataChanged();
      return { saved: true, memory: record };
    }

    case "recall": {
      const query = strArg(args, "query").trim();
      const limit = Math.min(20, Math.max(1, Math.round(numArg(args, "limit", 5))));
      const all = await db.memories.toArray();
      if (!query) return { matches: all.slice(0, limit) };
      const ranked = searchBM25(
        all.map((m) => ({ id: m.id, text: `${m.content} ${m.tags.join(" ")}`, record: m })),
        query,
        limit,
      );
      return {
        matches: ranked.map((r) => ({ ...r.item.record, score: Number(r.score.toFixed(2)) })),
      };
    }

    case "forget": {
      const id = strArg(args, "id").trim();
      const query = strArg(args, "query").trim();
      if (id) {
        await db.memories.delete(id);
        notifyDataChanged();
        return { deleted: true, id };
      }
      if (query) {
        const all = await db.memories.toArray();
        const matches = searchBM25(
          all.map((m) => ({ id: m.id, text: m.content, record: m })),
          query,
          1,
        );
        const best = matches[0];
        if (!best) return { deleted: false, reason: "Kein passender Eintrag gefunden." };
        await db.memories.delete(best.item.id);
        notifyDataChanged();
        return { deleted: true, id: best.item.id, content: best.item.record.content };
      }
      throw new Error("Bitte id oder query zum Vergessen angeben.");
    }

    case "search_documents": {
      const query = strArg(args, "query").trim();
      const limit = Math.min(10, Math.max(1, Math.round(numArg(args, "limit", 4))));
      const chunks = await db.chunks.toArray();
      if (chunks.length === 0) {
        return { matches: [], note: "Keine lokalen Dokumente hochgeladen." };
      }
      let queryEmbedding: number[] | undefined;
      if (ctx.settings.provider === "ollama" && ctx.settings.useEmbeddings) {
        queryEmbedding = await fetchOllamaEmbedding(
          ctx.settings.ollamaUrl,
          ctx.settings.embeddingModel,
          query,
        );
      }
      const ranked = searchBM25(
        chunks.map((c) => {
          const base: { id: string; text: string; embedding?: number[]; chunk: typeof c } = {
            id: c.id,
            text: c.content,
            chunk: c,
          };
          if (c.embedding) base.embedding = c.embedding;
          return base;
        }),
        query,
        limit,
        queryEmbedding,
      );
      return {
        matches: ranked.map((r) => ({
          source: r.item.chunk.documentName,
          chunkIndex: r.item.chunk.index + 1,
          score: Number(r.score.toFixed(2)),
          excerpt: r.item.chunk.content,
        })),
      };
    }

    case "save_note": {
      const title = strArg(args, "title").trim();
      const content = strArg(args, "content").trim();
      if (!title || !content) throw new Error("Titel und Inhalt der Notiz sind erforderlich.");
      const note = { id: createId("note"), title, content, updatedAt: Date.now() };
      await db.notes.put(note);
      notifyDataChanged();
      return { saved: true, note };
    }

    case "list_notes": {
      const notes = await db.notes.orderBy("updatedAt").reverse().toArray();
      return { notes };
    }

    case "add_task": {
      const title = strArg(args, "title").trim();
      if (!title) throw new Error("Aufgabentitel fehlt.");
      const task = { id: createId("task"), title, done: false, createdAt: Date.now() };
      await db.tasks.put(task);
      notifyDataChanged();
      return { created: true, task };
    }

    case "list_tasks": {
      const tasks = await db.tasks.orderBy("createdAt").reverse().toArray();
      return { tasks };
    }

    case "toggle_task": {
      const id = strArg(args, "id").trim();
      const existing = await db.tasks.get(id);
      if (!existing) throw new Error(`Aufgabe „${id}“ nicht gefunden.`);
      const updated = { ...existing, done: !existing.done };
      await db.tasks.put(updated);
      notifyDataChanged();
      return { updated: true, task: updated };
    }

    case "fetch_webpage": {
      const rawUrl = strArg(args, "url").trim();
      if (!/^https?:\/\//i.test(rawUrl)) {
        throw new Error("Bitte eine gültige http://- oder https://-URL angeben.");
      }
      try {
        const res = await fetch(rawUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        const plain = html
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        return { url: rawUrl, excerpt: plain.slice(0, 4000) };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(
          `Abruf blockiert oder fehlgeschlagen (${msg}). Viele Webseiten verbieten direkten Browser-Zugriff (CORS) ohne Server.`,
        );
      }
    }

    case "run_code": {
      const code = strArg(args, "code");
      return await runSandboxedCode(code, {}, 3000);
    }

    case "write_file": {
      const path = strArg(args, "path").trim().replace(/^\/+/, "");
      const content = strArg(args, "content");
      if (!path) throw new Error("Dateipfad fehlt.");
      const ext = path.split(".").pop()?.toLowerCase() ?? "txt";
      const language = strArg(args, "language").trim() || ext;
      const existing = await db.files.where("[threadId+path]").equals([ctx.threadId, path]).first();
      const record = {
        id: existing?.id ?? createId("file"),
        threadId: ctx.threadId,
        path,
        content,
        language,
        updatedAt: Date.now(),
      };
      await db.files.put(record);
      notifyDataChanged();
      return { saved: true, path, bytes: content.length };
    }

    case "list_files": {
      const files = await db.files.where("threadId").equals(ctx.threadId).toArray();
      return {
        files: files.map((f) => ({ path: f.path, language: f.language, bytes: f.content.length })),
      };
    }

    case "read_file": {
      const path = strArg(args, "path").trim().replace(/^\/+/, "");
      const file = await db.files.where("[threadId+path]").equals([ctx.threadId, path]).first();
      if (!file) throw new Error(`Datei „${path}“ existiert in diesem Chat nicht.`);
      return { path: file.path, language: file.language, content: file.content };
    }

    case "create_skill": {
      const rawName = strArg(args, "name")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_");
      const description = strArg(args, "description").trim();
      const code = strArg(args, "code");
      if (!rawName || !description || !code.trim()) {
        throw new Error("Name, Beschreibung und JavaScript-Code sind erforderlich.");
      }
      const parametersJson =
        strArg(args, "parameters_json").trim() ||
        JSON.stringify({ type: "object", properties: {} }, null, 2);
      const testArgsRaw = args["test_args"];
      const testArgs =
        testArgsRaw && typeof testArgsRaw === "object" && !Array.isArray(testArgsRaw)
          ? (testArgsRaw as Record<string, unknown>)
          : {};

      const testRun = await runSandboxedCode(code, testArgs, 3000);
      if (!testRun.ok) {
        throw new Error(`Selbsttest fehlgeschlagen: ${testRun.error ?? "Unbekannter Fehler"}`);
      }

      const existing = await db.skills.where("name").equals(rawName).first();
      const now = Date.now();
      const record: SkillRecord = {
        id: existing?.id ?? createId("skill"),
        name: rawName,
        description,
        parametersJson,
        code,
        enabled: true,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await db.skills.put(record);
      notifyDataChanged();
      return {
        saved: true,
        skill: { name: record.name, description: record.description },
        testResult: testRun,
      };
    }

    case "run_skill": {
      const rawName = strArg(args, "name")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_");
      const skill = await db.skills.where("name").equals(rawName).first();
      if (!skill) throw new Error(`Fähigkeit „${rawName}“ nicht gefunden.`);
      if (!skill.enabled) throw new Error(`Fähigkeit „${rawName}“ ist derzeit deaktiviert.`);
      const skillArgsRaw = args["args"];
      const skillArgs =
        skillArgsRaw && typeof skillArgsRaw === "object" && !Array.isArray(skillArgsRaw)
          ? (skillArgsRaw as Record<string, unknown>)
          : {};
      const outcome = await runSandboxedCode(skill.code, skillArgs, 3000);
      if (!outcome.ok) throw new Error(outcome.error ?? "Fehler bei der Ausführung.");
      return outcome;
    }

    case "pc_run_command": {
      const command = strArg(args, "command").trim();
      const cwd = strArg(args, "cwd").trim();
      if (!command) throw new Error("Befehl fehlt.");
      return await callPcBridge(ctx.settings, "/run", cwd ? { command, cwd } : { command });
    }

    case "pc_list_dir": {
      const dirPath = strArg(args, "path").trim() || ".";
      return await callPcBridge(ctx.settings, "/list", { path: dirPath });
    }

    case "pc_read_file": {
      const filePath = strArg(args, "path").trim();
      if (!filePath) throw new Error("Dateipfad fehlt.");
      return await callPcBridge(ctx.settings, "/read", { path: filePath });
    }

    case "pc_write_file": {
      const filePath = strArg(args, "path").trim();
      const content = strArg(args, "content");
      if (!filePath) throw new Error("Dateipfad fehlt.");
      return await callPcBridge(ctx.settings, "/write", { path: filePath, content });
    }

    default:
      throw new Error(`Unbekanntes Werkzeug: „${toolName}“`);
  }
}
