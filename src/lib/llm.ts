import type { AgentSettings } from "./settings";

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ParsedToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ChatCompletionMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_call_id?: string;
  name?: string;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: {
      name: string;
      arguments: string | Record<string, unknown>;
    };
  }>;
}

export interface OllamaModelInfo {
  name: string;
  size: number;
  modifiedAt: string;
}

export function normalizeToolArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return { raw: trimmed };
    }
  }
  return {};
}

export interface OllamaStreamEvent {
  textDelta: string;
  toolCalls: ParsedToolCall[];
  done: boolean;
  error?: string;
}

export function parseOllamaLine(line: string, idPrefix = "tc"): OllamaStreamEvent | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (typeof parsed["error"] === "string") {
    return { textDelta: "", toolCalls: [], done: true, error: parsed["error"] };
  }

  const message = (parsed["message"] ?? {}) as Record<string, unknown>;
  const textDelta = typeof message["content"] === "string" ? message["content"] : "";
  const rawCalls = Array.isArray(message["tool_calls"]) ? message["tool_calls"] : [];
  const toolCalls: ParsedToolCall[] = [];

  for (let i = 0; i < rawCalls.length; i += 1) {
    const entry = rawCalls[i] as Record<string, unknown> | undefined;
    const fn = (entry?.["function"] ?? {}) as Record<string, unknown>;
    const name = typeof fn["name"] === "string" ? fn["name"] : "";
    if (!name) continue;
    const id = typeof entry?.["id"] === "string" && entry["id"] ? entry["id"] : `${idPrefix}_${i}`;
    toolCalls.push({
      id,
      name,
      arguments: normalizeToolArgs(fn["arguments"]),
    });
  }

  return {
    textDelta,
    toolCalls,
    done: Boolean(parsed["done"]),
  };
}

export interface OpenAISseDelta {
  textDelta: string;
  toolCallDeltas: Array<{
    index: number;
    id?: string;
    name?: string;
    argumentsChunk?: string;
  }>;
  done: boolean;
}

export function parseOpenAISseLine(line: string): OpenAISseDelta | null {
  const trimmed = line.trim();
  if (!trimmed || !trimmed.startsWith("data:")) return null;
  const payload = trimmed.slice(5).trim();
  if (payload === "[DONE]") {
    return { textDelta: "", toolCallDeltas: [], done: true };
  }
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return null;
  }
  const choices = Array.isArray(parsed["choices"]) ? parsed["choices"] : [];
  const first = choices[0] as Record<string, unknown> | undefined;
  const delta = (first?.["delta"] ?? {}) as Record<string, unknown>;
  const textDelta = typeof delta["content"] === "string" ? delta["content"] : "";
  const rawToolDeltas = Array.isArray(delta["tool_calls"]) ? delta["tool_calls"] : [];
  const toolCallDeltas: OpenAISseDelta["toolCallDeltas"] = [];

  for (const item of rawToolDeltas) {
    const obj = item as Record<string, unknown>;
    const fn = (obj["function"] ?? {}) as Record<string, unknown>;
    const entry: OpenAISseDelta["toolCallDeltas"][number] = {
      index: typeof obj["index"] === "number" ? obj["index"] : 0,
    };
    if (typeof obj["id"] === "string") entry.id = obj["id"];
    if (typeof fn["name"] === "string") entry.name = fn["name"];
    if (typeof fn["arguments"] === "string") entry.argumentsChunk = fn["arguments"];
    toolCallDeltas.push(entry);
  }

  return {
    textDelta,
    toolCallDeltas,
    done: first?.["finish_reason"] === "stop" || first?.["finish_reason"] === "tool_calls",
  };
}

export async function fetchOllamaModels(
  ollamaUrl: string,
  ollamaApiKey?: string,
): Promise<OllamaModelInfo[]> {
  const base = ollamaUrl.trim().replace(/\/+$/, "");
  const headers: Record<string, string> = {};
  if (ollamaApiKey?.trim()) {
    headers["Authorization"] = `Bearer ${ollamaApiKey.trim()}`;
  }
  const res = await fetch(`${base}/api/tags`, { method: "GET", headers });
  if (!res.ok) {
    throw new Error(`Ollama antwortete mit HTTP ${res.status}.`);
  }
  const data = (await res.json()) as {
    models?: Array<{ name?: string; size?: number; modified_at?: string }>;
  };
  return (data.models ?? [])
    .filter(
      (m): m is { name: string; size?: number; modified_at?: string } => typeof m.name === "string",
    )
    .map((m) => ({
      name: m.name,
      size: typeof m.size === "number" ? m.size : 0,
      modifiedAt: typeof m.modified_at === "string" ? m.modified_at : "",
    }));
}

export interface StreamTurnResult {
  text: string;
  toolCalls: ParsedToolCall[];
}

export async function streamModelTurn(params: {
  settings: AgentSettings;
  messages: ChatCompletionMessage[];
  tools: ToolDefinition[];
  signal: AbortSignal;
  onTextDelta: (delta: string) => void;
}): Promise<StreamTurnResult> {
  const { settings, messages, tools, signal, onTextDelta } = params;
  if (settings.provider === "ollama") {
    return streamOllamaTurn({ settings, messages, tools, signal, onTextDelta });
  }
  return streamOpenAITurn({ settings, messages, tools, signal, onTextDelta });
}

async function streamOllamaTurn(params: {
  settings: AgentSettings;
  messages: ChatCompletionMessage[];
  tools: ToolDefinition[];
  signal: AbortSignal;
  onTextDelta: (delta: string) => void;
}): Promise<StreamTurnResult> {
  const { settings, messages, tools, signal, onTextDelta } = params;
  const ollamaMessages = messages.map((m) => {
    if (m.role === "assistant" && m.tool_calls?.length) {
      return {
        role: "assistant",
        content: m.content,
        tool_calls: m.tool_calls.map((tc) => ({
          function: {
            name: tc.function.name,
            arguments: normalizeToolArgs(tc.function.arguments),
          },
        })),
      };
    }
    if (m.role === "tool") {
      return { role: "tool", content: m.content };
    }
    return { role: m.role, content: m.content };
  });

  let response: Response;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (settings.ollamaApiKey.trim()) {
      headers["Authorization"] = `Bearer ${settings.ollamaApiKey.trim()}`;
    }
    response = await fetch(`${settings.ollamaUrl}/api/chat`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: settings.ollamaModel,
        messages: ollamaMessages,
        tools: tools.length > 0 ? tools : undefined,
        stream: true,
      }),
      signal,
    });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new Error(
      `Verbindung zu Ollama (${settings.ollamaUrl}) fehlgeschlagen. Läuft Ollama und ist OLLAMA_ORIGINS gesetzt? Öffne die Einrichtungshilfe.`,
    );
  }

  if (!response.ok || !response.body) {
    const bodyText = await response.text().catch(() => "");
    throw new Error(
      `Ollama Fehler (HTTP ${response.status}): ${bodyText.slice(0, 240) || "Modell prüfen oder Einrichtung öffnen."}`,
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";
  const toolCalls: ParsedToolCall[] = [];
  let callCounter = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const parsed = parseOllamaLine(line, `tc_${Date.now()}_${callCounter}`);
      if (!parsed) continue;
      if (parsed.error) throw new Error(`Ollama: ${parsed.error}`);
      if (parsed.textDelta) {
        fullText += parsed.textDelta;
        onTextDelta(parsed.textDelta);
      }
      for (const tc of parsed.toolCalls) {
        callCounter += 1;
        toolCalls.push(tc);
      }
    }
  }

  if (buffer.trim()) {
    const parsed = parseOllamaLine(buffer, `tc_${Date.now()}_${callCounter}`);
    if (parsed?.error) throw new Error(`Ollama: ${parsed.error}`);
    if (parsed?.textDelta) {
      fullText += parsed.textDelta;
      onTextDelta(parsed.textDelta);
    }
    if (parsed?.toolCalls.length) {
      toolCalls.push(...parsed.toolCalls);
    }
  }

  return { text: fullText, toolCalls };
}

async function streamOpenAITurn(params: {
  settings: AgentSettings;
  messages: ChatCompletionMessage[];
  tools: ToolDefinition[];
  signal: AbortSignal;
  onTextDelta: (delta: string) => void;
}): Promise<StreamTurnResult> {
  const { settings, messages, tools, signal, onTextDelta } = params;
  if (!settings.openaiApiKey.trim()) {
    throw new Error("Bitte trage zuerst deinen eigenen API-Schlüssel in den Einstellungen ein.");
  }

  const formattedMessages = messages.map((m) => {
    if (m.role === "assistant" && m.tool_calls?.length) {
      return {
        role: "assistant",
        content: m.content || null,
        tool_calls: m.tool_calls.map((tc) => ({
          id: tc.id,
          type: "function",
          function: {
            name: tc.function.name,
            arguments:
              typeof tc.function.arguments === "string"
                ? tc.function.arguments
                : JSON.stringify(tc.function.arguments),
          },
        })),
      };
    }
    if (m.role === "tool") {
      return { role: "tool", tool_call_id: m.tool_call_id, content: m.content };
    }
    return { role: m.role, content: m.content };
  });

  const response = await fetch(`${settings.openaiBaseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.openaiApiKey.trim()}`,
    },
    body: JSON.stringify({
      model: settings.openaiModel,
      messages: formattedMessages,
      tools: tools.length > 0 ? tools : undefined,
      stream: true,
    }),
    signal,
  });

  if (!response.ok || !response.body) {
    const bodyText = await response.text().catch(() => "");
    throw new Error(`Anbieter-Fehler (HTTP ${response.status}): ${bodyText.slice(0, 240)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";
  const partialCalls = new Map<number, { id: string; name: string; rawArgs: string }>();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const ev = parseOpenAISseLine(line);
      if (!ev) continue;
      if (ev.textDelta) {
        fullText += ev.textDelta;
        onTextDelta(ev.textDelta);
      }
      for (const delta of ev.toolCallDeltas) {
        const existing = partialCalls.get(delta.index) ?? {
          id: delta.id ?? `call_${Date.now()}_${delta.index}`,
          name: "",
          rawArgs: "",
        };
        if (delta.id) existing.id = delta.id;
        if (delta.name) existing.name += delta.name;
        if (delta.argumentsChunk) existing.rawArgs += delta.argumentsChunk;
        partialCalls.set(delta.index, existing);
      }
    }
  }

  const toolCalls: ParsedToolCall[] = Array.from(partialCalls.entries())
    .sort(([a], [b]) => a - b)
    .filter(([, entry]) => Boolean(entry.name))
    .map(([, entry]) => ({
      id: entry.id,
      name: entry.name,
      arguments: normalizeToolArgs(entry.rawArgs),
    }));

  return { text: fullText, toolCalls };
}
