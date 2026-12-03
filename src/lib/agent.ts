import {
  createId,
  getDb,
  notifyDataChanged,
  type AgentMessagePart,
  type MessageRecord,
  type ToolMessagePart,
} from "./db";
import { streamModelTurn, type ChatCompletionMessage } from "./llm";
import { searchBM25 } from "./search";
import type { AgentSettings } from "./settings";
import { buildToolDefinitionsForSettings, executeAgentTool } from "./tools";

function extractPlainText(parts: AgentMessagePart[]): string {
  return parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("\n")
    .trim();
}

async function buildSystemContext(
  settings: AgentSettings,
  threadId: string,
  latestUserText: string,
): Promise<string> {
  const db = getDb();
  const [memories, skills, files, docCount] = await Promise.all([
    db.memories.toArray(),
    db.skills
      .where("enabled")
      .equals(1)
      .toArray()
      .catch(() => db.skills.filter((s) => s.enabled).toArray()),
    db.files.where("threadId").equals(threadId).toArray(),
    db.documents.count(),
  ]);

  const sections: string[] = [settings.systemPrompt.trim()];

  if (memories.length > 0) {
    const matched = searchBM25(
      memories.map((m) => ({ id: m.id, text: `${m.content} ${m.tags.join(" ")}`, record: m })),
      latestUserText,
      6,
    ).map((r) => r.item.record);
    const highPriority = memories
      .filter((m) => m.importance >= 4 && !matched.some((hit) => hit.id === m.id))
      .slice(0, 4);
    const selected = [...matched, ...highPriority].slice(0, 8);
    if (selected.length > 0) {
      sections.push(
        "Bekannte Fakten über den Nutzer:\n" + selected.map((m) => `- ${m.content}`).join("\n"),
      );
    }
  }

  if (skills.length > 0) {
    sections.push(
      "Aktive selbstgelernte Fähigkeiten (nutzbar als skill_<name> oder via run_skill):\n" +
        skills.map((s) => `- ${s.name}: ${s.description}`).join("\n"),
    );
  }

  if (docCount > 0) {
    sections.push(
      `Es sind ${docCount} lokale Dokumente hinterlegt. Nutze search_documents bei Fragen zu hochgeladenen Dateien und nenne immer den Dateinamen.`,
    );
  }

  if (files.length > 0) {
    sections.push(
      "Aktuelle Projektdateien in diesem Chat:\n" +
        files.map((f) => `- ${f.path} (${f.language})`).join("\n"),
    );
  }

  return sections.join("\n\n");
}

export interface RunAgentTurnParams {
  threadId: string;
  history: MessageRecord[];
  userText: string;
  settings: AgentSettings;
  signal: AbortSignal;
  onAssistantDraft: (draft: MessageRecord) => void;
}

export async function runAgentTurn(params: RunAgentTurnParams): Promise<MessageRecord> {
  const { threadId, history, userText, settings, signal, onAssistantDraft } = params;
  const db = getDb();

  const systemPrompt = await buildSystemContext(settings, threadId, userText);
  const llmMessages: ChatCompletionMessage[] = [{ role: "system", content: systemPrompt }];

  for (const msg of history.slice(-16)) {
    const text = extractPlainText(msg.parts);
    if (text) {
      llmMessages.push({ role: msg.role, content: text });
    }
  }
  llmMessages.push({ role: "user", content: userText });

  const assistantMsg: MessageRecord = {
    id: createId("msg"),
    threadId,
    role: "assistant",
    parts: [],
    createdAt: Date.now(),
  };

  const emitDraft = () => {
    onAssistantDraft({
      ...assistantMsg,
      parts: assistantMsg.parts.map((p) => ({ ...p })),
    });
  };

  const maxSteps = Math.min(20, Math.max(1, settings.maxSteps));

  for (let step = 0; step < maxSteps; step += 1) {
    if (signal.aborted) break;
    const allSkills = await db.skills.toArray();
    const tools = buildToolDefinitionsForSettings(allSkills, settings.pcBridgeEnabled);

    let activeTextIndex: number | null = null;
    const result = await streamModelTurn({
      settings,
      messages: llmMessages,
      tools,
      signal,
      onTextDelta: (delta) => {
        if (activeTextIndex === null) {
          assistantMsg.parts.push({ type: "text", text: delta });
          activeTextIndex = assistantMsg.parts.length - 1;
        } else {
          const current = assistantMsg.parts[activeTextIndex];
          if (current && current.type === "text") {
            current.text += delta;
          }
        }
        emitDraft();
      },
    });

    if (result.toolCalls.length === 0) {
      break;
    }

    llmMessages.push({
      role: "assistant",
      content: result.text,
      tool_calls: result.toolCalls.map((tc) => ({
        id: tc.id,
        type: "function",
        function: {
          name: tc.name,
          arguments: JSON.stringify(tc.arguments),
        },
      })),
    });

    for (const call of result.toolCalls) {
      if (signal.aborted) break;
      const toolPart: ToolMessagePart = {
        type: "dynamic-tool",
        toolCallId: call.id,
        toolName: call.name,
        state: "input-available",
        input: call.arguments,
      };
      assistantMsg.parts.push(toolPart);
      emitDraft();

      try {
        const output = await executeAgentTool(call.name, call.arguments, { threadId, settings });
        toolPart.state = "output-available";
        toolPart.output = output;
        emitDraft();
        llmMessages.push({
          role: "tool",
          tool_call_id: call.id,
          name: call.name,
          content: JSON.stringify(output),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        toolPart.state = "output-error";
        toolPart.errorText = message;
        emitDraft();
        llmMessages.push({
          role: "tool",
          tool_call_id: call.id,
          name: call.name,
          content: JSON.stringify({ error: message }),
        });
      }
    }
  }

  if (assistantMsg.parts.length === 0) {
    assistantMsg.parts.push({
      type: "text",
      text: signal.aborted ? "Generierung gestoppt." : "Keine Antwort vom Modell erhalten.",
    });
  }

  await db.messages.put(assistantMsg);
  await db.threads.update(threadId, { updatedAt: Date.now() });
  notifyDataChanged();
  return assistantMsg;
}
