import { describe, expect, it } from "vitest";
import { evaluateExpression } from "@/lib/calculator";
import { normalizeToolArgs, parseOllamaLine, parseOpenAISseLine } from "@/lib/llm";
import { runSandboxedCode, type WorkerFactory, type WorkerLike } from "@/lib/sandbox";
import { chunkText, cosineSimilarity, searchBM25 } from "@/lib/search";
import {
  DEFAULT_SYSTEM_PROMPT,
  DEFAULT_SYSTEM_PROMPT_EN,
  loadSettings,
  resetSettings,
  saveSettings,
  setAppLanguage,
} from "@/lib/settings";

describe("Rechner (evaluateExpression)", () => {
  it("berechnet Punkt-vor-Strich, Klammern, Potenzen und Funktionen korrekt", () => {
    expect(evaluateExpression("2 + 3 * 4")).toBe(14);
    expect(evaluateExpression("(12 + 8) * 3.5")).toBe(70);
    expect(evaluateExpression("2^10")).toBe(1024);
    expect(evaluateExpression("sqrt(81) + round(3.6)")).toBe(13);
    expect(evaluateExpression("-5 + max(2, 9)")).toBe(4);
  });

  it("verhindert Division durch Null und ungültige Ausdrücke", () => {
    expect(() => evaluateExpression("10 / 0")).toThrow(/Division durch Null/);
    expect(() => evaluateExpression("")).toThrow(/nicht leer/);
    expect(() => evaluateExpression("2 + alert(1)")).toThrow(/Unbekannte Funktion/);
  });
});

describe("Sandbox-Zeitlimit & Ausführung (runSandboxedCode)", () => {
  it("bricht Fähigkeiten nach Ablauf des Zeitlimits sauber ab und terminiert den Worker", async () => {
    let terminated = false;
    const hangingFactory: WorkerFactory = () => {
      const worker: WorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage: () => {
          // simuliert eine Endlosschleife, die nie antwortet
        },
        terminate: () => {
          terminated = true;
        },
      };
      return { worker, cleanup: () => worker.terminate() };
    };

    const result = await runSandboxedCode("while(true){}", {}, 80, hangingFactory);
    expect(result.ok).toBe(false);
    expect(result.timedOut).toBe(true);
    expect(terminated).toBe(true);
    expect(result.error).toMatch(/Zeitlimit/);
  });

  it("liefert Rückgabewert und Konsolen-Logs aus dem Sandbox-Worker", async () => {
    const okFactory: WorkerFactory = () => {
      const worker: WorkerLike = {
        onmessage: null,
        onerror: null,
        postMessage: () => {
          queueMicrotask(() => {
            worker.onmessage?.({
              data: { ok: true, result: { usd: 108 }, logs: ["rechne um"] },
            });
          });
        },
        terminate: () => {},
      };
      return { worker, cleanup: () => {} };
    };

    const result = await runSandboxedCode("return { usd: 108 };", { betrag: 100 }, 500, okFactory);
    expect(result.ok).toBe(true);
    expect(result.result).toEqual({ usd: 108 });
    expect(result.logs).toEqual(["rechne um"]);
  });
});

describe("Gedächtnis- & Dokumentensuche (searchBM25 & chunkText)", () => {
  it("findet passende Fakten per BM25 an erster Stelle", () => {
    const memories = [
      { id: "m1", text: "Leon spielt gern Fußball am Wochenende." },
      { id: "m2", text: "Leon programmiert ein Roblox Spiel in Lua mit einer RTX 3060." },
      { id: "m3", text: "Lieblingsfarbe ist Bernstein und Grafit." },
    ];

    const hits = searchBM25(memories, "Roblox Lua", 3);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.item.id).toBe("m2");
  });

  it("kombiniert optionale Embeddings über Kosinus-Ähnlichkeit", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);

    const items = [
      { id: "a", text: "völlig anderes thema", embedding: [0, 1] },
      { id: "b", text: "ohne schlagwort", embedding: [0.99, 0.05] },
    ];
    const hits = searchBM25(items, "unbekannteswort", 2, [1, 0]);
    expect(hits[0]?.item.id).toBe("b");
  });

  it("teilt lange Dokumente in überlappende Abschnitte", () => {
    const longText = "Satz eins über Roblox. ".repeat(80);
    const chunks = chunkText(longText, 300, 50);
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks[0]?.length).toBeLessThanOrEqual(300);
  });
});

describe("Tool-Call-Auswertung (Ollama & OpenAI-kompatibel)", () => {
  it("wertet Ollama-Streaming-Zeilen mit Text und Tool-Calls korrekt aus", () => {
    const line = JSON.stringify({
      message: {
        role: "assistant",
        content: "Ich rechne das aus.",
        tool_calls: [
          {
            function: { name: "calculate", arguments: { expression: "6 * 7" } },
          },
        ],
      },
      done: false,
    });
    const parsed = parseOllamaLine(line, "t1");
    expect(parsed?.textDelta).toBe("Ich rechne das aus.");
    expect(parsed?.toolCalls).toEqual([
      { id: "t1_0", name: "calculate", arguments: { expression: "6 * 7" } },
    ]);
  });

  it("wertet OpenAI-SSE-Deltas und JSON-Argumente korrekt aus", () => {
    const sse =
      'data: {"choices":[{"delta":{"content":"Hallo","tool_calls":[{"index":0,"id":"call_1","function":{"name":"remember","arguments":"{\\"content\\":\\"Test\\"}"}}]}}]}';
    const parsed = parseOpenAISseLine(sse);
    expect(parsed?.textDelta).toBe("Hallo");
    expect(parsed?.toolCallDeltas[0]?.name).toBe("remember");
    expect(normalizeToolArgs('{"expression":"1+1"}')).toEqual({ expression: "1+1" });
  });
});

describe("Sprachumschaltung (DE / EN)", () => {
  it("speichert Englisch/Deutsch in localStorage und passt den Standard-Systemprompt an", () => {
    resetSettings();
    expect(loadSettings().language).toBe("de");

    const en = setAppLanguage("en");
    expect(en.language).toBe("en");
    expect(loadSettings().language).toBe("en");
    expect(loadSettings().systemPrompt).toBe(DEFAULT_SYSTEM_PROMPT_EN);

    const de = setAppLanguage("de");
    expect(de.language).toBe("de");
    expect(loadSettings().systemPrompt).toBe(DEFAULT_SYSTEM_PROMPT);
  });

  it("überschreibt einen eigenen Systemprompt beim Sprachwechsel nicht", () => {
    resetSettings();
    const custom = { ...loadSettings(), systemPrompt: "Mein eigener Prompt" };
    saveSettings(custom);

    setAppLanguage("en");
    expect(loadSettings().language).toBe("en");
    expect(loadSettings().systemPrompt).toBe("Mein eigener Prompt");
  });
});
