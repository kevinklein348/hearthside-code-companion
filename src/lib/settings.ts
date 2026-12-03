export type ProviderKind = "ollama" | "openai-compatible";
export type AppLanguage = "de" | "en";

export interface AgentSettings {
  language: AppLanguage;
  provider: ProviderKind;
  ollamaUrl: string;
  ollamaApiKey: string;
  ollamaModel: string;
  useEmbeddings: boolean;
  embeddingModel: string;
  openaiBaseUrl: string;
  openaiApiKey: string;
  openaiModel: string;
  systemPrompt: string;
  maxSteps: number;
  pcBridgeEnabled: boolean;
  pcBridgeUrl: string;
  pcBridgeToken: string;
}

const STORAGE_KEY = "nodus-settings-v1";

export const DEFAULT_SYSTEM_PROMPT = `Du bist Nodus, ein persönlicher, lernfähiger und lokal arbeitender KI-Assistent.
Antworte klar, strukturiert und auf Deutsch, solange der Nutzer nichts anderes schreibt.
- Nutze deine Werkzeuge aktiv: Rechne mit calculate, merke dir wichtige Fakten über den Nutzer mit remember, durchsuche hochgeladene Dokumente mit search_documents und zitiere dabei den Dateinamen.
- Beim Programmieren (z. B. JavaScript, TypeScript oder Lua für Roblox): Schreibe sauberen Code. JavaScript kannst du mit run_code testen und bei Fehlern selbst korrigieren. Bei Projekten mit mehreren Dateien lege sie mit write_file an, damit der Nutzer alles als ZIP herunterladen kann.
- Wenn der Nutzer dir eine neue wiederkehrende Fähigkeit beibringen will, erstelle sie mit create_skill (mit klarem Namen, Beschreibung, Parametern und JavaScript-Code) und teste sie direkt.`;

export const DEFAULT_SYSTEM_PROMPT_EN = `You are Nodus, a personal, self-learning, local-first AI assistant.
Reply clearly, concisely, and in English unless the user writes in another language.
- Use your tools proactively: calculate with calculate, save important facts about the user with remember, search uploaded documents with search_documents and cite the filename.
- When coding (e.g. JavaScript, TypeScript, or Lua for Roblox): write clean code. Test JavaScript with run_code and fix errors yourself. For multi-file projects, save them with write_file so the user can download everything as a ZIP.
- When the user teaches you a recurring capability, create it with create_skill (with a clear name, description, parameters, and JavaScript code) and test it immediately.`;

export function getDefaultSystemPrompt(language: AppLanguage): string {
  return language === "en" ? DEFAULT_SYSTEM_PROMPT_EN : DEFAULT_SYSTEM_PROMPT;
}

export const DEFAULT_SETTINGS: AgentSettings = {
  language: "de",
  provider: "ollama",
  ollamaUrl: "http://localhost:11434",
  ollamaApiKey: "",
  ollamaModel: "qwen2.5-coder:7b",
  useEmbeddings: false,
  embeddingModel: "nomic-embed-text",
  openaiBaseUrl: "https://api.openai.com/v1",
  openaiApiKey: "",
  openaiModel: "gpt-4o-mini",
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  maxSteps: 8,
  pcBridgeEnabled: false,
  pcBridgeUrl: "http://localhost:11435",
  pcBridgeToken: "",
};

export function loadSettings(): AgentSettings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AgentSettings>;
    return {
      language: parsed.language === "en" ? "en" : "de",
      provider: parsed.provider === "openai-compatible" ? "openai-compatible" : "ollama",
      ollamaUrl:
        typeof parsed.ollamaUrl === "string" && parsed.ollamaUrl.trim()
          ? parsed.ollamaUrl.trim().replace(/\/+$/, "")
          : DEFAULT_SETTINGS.ollamaUrl,
      ollamaApiKey: typeof parsed.ollamaApiKey === "string" ? parsed.ollamaApiKey : "",
      ollamaModel:
        typeof parsed.ollamaModel === "string" && parsed.ollamaModel.trim()
          ? parsed.ollamaModel.trim()
          : DEFAULT_SETTINGS.ollamaModel,
      useEmbeddings: Boolean(parsed.useEmbeddings),
      embeddingModel:
        typeof parsed.embeddingModel === "string" && parsed.embeddingModel.trim()
          ? parsed.embeddingModel.trim()
          : DEFAULT_SETTINGS.embeddingModel,
      openaiBaseUrl:
        typeof parsed.openaiBaseUrl === "string" && parsed.openaiBaseUrl.trim()
          ? parsed.openaiBaseUrl.trim().replace(/\/+$/, "")
          : DEFAULT_SETTINGS.openaiBaseUrl,
      openaiApiKey: typeof parsed.openaiApiKey === "string" ? parsed.openaiApiKey : "",
      openaiModel:
        typeof parsed.openaiModel === "string" && parsed.openaiModel.trim()
          ? parsed.openaiModel.trim()
          : DEFAULT_SETTINGS.openaiModel,
      systemPrompt:
        typeof parsed.systemPrompt === "string" && parsed.systemPrompt.trim()
          ? parsed.systemPrompt
          : DEFAULT_SETTINGS.systemPrompt,
      maxSteps:
        typeof parsed.maxSteps === "number" && parsed.maxSteps >= 1 && parsed.maxSteps <= 20
          ? Math.floor(parsed.maxSteps)
          : DEFAULT_SETTINGS.maxSteps,
      pcBridgeEnabled: Boolean(parsed.pcBridgeEnabled),
      pcBridgeUrl:
        typeof parsed.pcBridgeUrl === "string" && parsed.pcBridgeUrl.trim()
          ? parsed.pcBridgeUrl.trim().replace(/\/+$/, "")
          : DEFAULT_SETTINGS.pcBridgeUrl,
      pcBridgeToken: typeof parsed.pcBridgeToken === "string" ? parsed.pcBridgeToken : "",
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(next: AgentSettings): void {
  if (typeof window === "undefined") return;
  const sanitized: AgentSettings = {
    ...next,
    language: next.language === "en" ? "en" : "de",
    ollamaUrl: next.ollamaUrl.trim().replace(/\/+$/, "") || DEFAULT_SETTINGS.ollamaUrl,
    openaiBaseUrl: next.openaiBaseUrl.trim().replace(/\/+$/, "") || DEFAULT_SETTINGS.openaiBaseUrl,
    pcBridgeUrl: next.pcBridgeUrl.trim().replace(/\/+$/, "") || DEFAULT_SETTINGS.pcBridgeUrl,
    maxSteps: Math.min(20, Math.max(1, Math.floor(next.maxSteps || DEFAULT_SETTINGS.maxSteps))),
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
  window.dispatchEvent(new CustomEvent("nodus:settings-changed", { detail: sanitized }));
}

export function setAppLanguage(language: AppLanguage): AgentSettings {
  const current = loadSettings();
  const usesDefaultPrompt =
    current.systemPrompt.trim() === DEFAULT_SYSTEM_PROMPT.trim() ||
    current.systemPrompt.trim() === DEFAULT_SYSTEM_PROMPT_EN.trim();
  const next: AgentSettings = {
    ...current,
    language,
    systemPrompt: usesDefaultPrompt ? getDefaultSystemPrompt(language) : current.systemPrompt,
  };
  saveSettings(next);
  return next;
}

export function resetSettings(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(
    new CustomEvent("nodus:settings-changed", { detail: { ...DEFAULT_SETTINGS } }),
  );
}

export function getActiveModelName(settings: AgentSettings): string {
  return settings.provider === "ollama" ? settings.ollamaModel : settings.openaiModel;
}
