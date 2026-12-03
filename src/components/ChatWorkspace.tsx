import { Link } from "@tanstack/react-router";
import { DownloadIcon, FolderCodeIcon, PlugZapIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { CodeBlock } from "@/components/ai-elements/code-block";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "@/components/ai-elements/tool";
import { NodusLogo } from "@/components/NodusLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { runAgentTurn } from "@/lib/agent";
import { downloadWorkspaceZip } from "@/lib/backup";
import {
  createId,
  getDb,
  notifyDataChanged,
  type MessageRecord,
  type WorkspaceFileRecord,
} from "@/lib/db";
import { fetchOllamaModels } from "@/lib/llm";
import {
  DEFAULT_SETTINGS,
  getActiveModelName,
  loadSettings,
  type AgentSettings,
} from "@/lib/settings";

const TOOL_LABELS: Record<string, string> = {
  calculate: "Rechner",
  get_datetime: "Datum & Uhrzeit",
  remember: "Fakt merken",
  recall: "Gedächtnis abfragen",
  forget: "Fakt vergessen",
  search_documents: "Dokumente durchsuchen",
  save_note: "Notiz speichern",
  list_notes: "Notizen lesen",
  add_task: "Aufgabe anlegen",
  list_tasks: "Aufgaben lesen",
  toggle_task: "Aufgabe abhaken",
  fetch_webpage: "Webseite abrufen",
  run_code: "Code ausführen (Sandbox)",
  write_file: "Projektdatei schreiben",
  list_files: "Projektdateien listen",
  read_file: "Projektdatei lesen",
  create_skill: "Neue Fähigkeit lernen",
  run_skill: "Fähigkeit ausführen",
  pc_run_command: "PC-Befehl ausführen",
  pc_list_dir: "PC-Ordner lesen",
  pc_read_file: "PC-Datei lesen",
  pc_write_file: "PC-Datei schreiben",
};

const STARTER_PROMPTS = [
  "Merk dir: Ich entwickle gern Roblox-Spiele in Lua und mag knappe Antworten.",
  "Schreib ein Roblox-Münzsystem mit Server-Skript und UI als Projektdateien.",
  "Bring dir eine neue Fähigkeit bei, die Euro in USD umrechnet, und teste sie.",
  "Rechne (2450 * 1.19) / 12 und führe ein kleines JS-Testskript aus.",
];

export function ChatWorkspace({ threadId }: { threadId: string }) {
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [draftAssistant, setDraftAssistant] = useState<MessageRecord | null>(null);
  const [files, setFiles] = useState<WorkspaceFileRecord[]>([]);
  const [filesOpen, setFilesOpen] = useState(false);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<"ready" | "submitted" | "streaming" | "error">("ready");
  const [settings, setSettings] = useState<AgentSettings>(DEFAULT_SETTINGS);
  const [ollamaReachable, setOllamaReachable] = useState<boolean | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const focusInput = useCallback(() => {
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  }, []);

  const loadThreadState = useCallback(async () => {
    if (typeof window === "undefined") return;
    const db = getDb();
    const existingThread = await db.threads.get(threadId);
    if (!existingThread) {
      const now = Date.now();
      await db.threads.put({ id: threadId, title: "Neuer Chat", createdAt: now, updatedAt: now });
      notifyDataChanged();
    }
    const [loadedMessages, loadedFiles] = await Promise.all([
      db.messages.where("threadId").equals(threadId).sortBy("createdAt"),
      db.files.where("threadId").equals(threadId).sortBy("path"),
    ]);
    setMessages(loadedMessages);
    setFiles(loadedFiles);
  }, [threadId]);

  useEffect(() => {
    const current = loadSettings();
    setSettings(current);
    void loadThreadState();
    focusInput();

    if (current.provider === "ollama") {
      fetchOllamaModels(current.ollamaUrl, current.ollamaApiKey)
        .then(() => setOllamaReachable(true))
        .catch(() => setOllamaReachable(false));
    } else {
      setOllamaReachable(Boolean(current.openaiApiKey.trim()));
    }

    const onData = () => {
      void getDb().files.where("threadId").equals(threadId).sortBy("path").then(setFiles);
    };
    window.addEventListener("nodus:data-changed", onData);
    return () => {
      window.removeEventListener("nodus:data-changed", onData);
      abortRef.current?.abort();
    };
  }, [threadId, loadThreadState, focusInput]);

  const sendText = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || status === "submitted" || status === "streaming") return;

      const db = getDb();
      const currentSettings = loadSettings();
      setSettings(currentSettings);
      setInput("");
      setStatus("submitted");
      focusInput();

      const userMsg: MessageRecord = {
        id: createId("msg"),
        threadId,
        role: "user",
        parts: [{ type: "text", text }],
        createdAt: Date.now(),
      };

      const priorHistory = [...messages];
      const nextMessages = [...priorHistory, userMsg];
      setMessages(nextMessages);
      await db.messages.put(userMsg);

      if (priorHistory.length === 0) {
        const shortTitle = text.length > 42 ? `${text.slice(0, 42)}…` : text;
        await db.threads.update(threadId, { title: shortTitle, updatedAt: Date.now() });
      } else {
        await db.threads.update(threadId, { updatedAt: Date.now() });
      }
      notifyDataChanged();

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const completed = await runAgentTurn({
          threadId,
          history: priorHistory,
          userText: text,
          settings: currentSettings,
          signal: controller.signal,
          onAssistantDraft: (draft) => {
            setStatus("streaming");
            setDraftAssistant(draft);
          },
        });
        setDraftAssistant(null);
        setMessages((prev) => [...prev, completed]);
        setStatus("ready");
        setOllamaReachable(true);
      } catch (err) {
        setDraftAssistant(null);
        if (controller.signal.aborted) {
          setStatus("ready");
        } else {
          const errorText = err instanceof Error ? err.message : String(err);
          const errMsg: MessageRecord = {
            id: createId("msg"),
            threadId,
            role: "assistant",
            parts: [{ type: "text", text: `**Fehler:** ${errorText}` }],
            createdAt: Date.now(),
          };
          await db.messages.put(errMsg);
          setMessages((prev) => [...prev, errMsg]);
          setStatus("error");
          toast.error(errorText);
        }
      } finally {
        abortRef.current = null;
        focusInput();
      }
    },
    [messages, status, threadId, focusInput],
  );

  const handlePromptSubmit = (msg: PromptInputMessage) => {
    void sendText(msg.text || input);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setStatus("ready");
    focusInput();
  };

  const renderedMessages = draftAssistant ? [...messages, draftAssistant] : messages;
  const isGenerating = status === "submitted" || status === "streaming";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-mono text-xs text-muted-foreground">
            {getActiveModelName(settings)}
          </span>
          <Badge variant="outline" className="hidden font-mono text-[11px] sm:inline-flex">
            100 % lokal im Browser
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          {files.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setFilesOpen(true)}
              className="gap-1.5"
            >
              <FolderCodeIcon className="size-3.5 text-primary" />
              <span>{files.length} Dateien</span>
            </Button>
          )}
          {ollamaReachable === false && (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="gap-1.5 border-status-warn/50 text-status-warn"
            >
              <Link to="/setup">
                <PlugZapIcon className="size-3.5" />
                <span className="hidden sm:inline">Ollama einrichten</span>
                <span className="sm:hidden">Setup</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      <Conversation className="flex-1">
        <ConversationContent className="mx-auto w-full max-w-3xl gap-6 px-3 py-5 sm:px-6">
          {renderedMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center sm:py-16">
              <NodusLogo className="size-12 mb-4" />
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Nodus steht bereit
              </h1>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Dein persönlicher Agent mit lokalem Gedächtnis, Dokumentensuche, Code-Sandbox und
                selbstgelernten Fähigkeiten – ohne Lovable-Credits.
              </p>

              {ollamaReachable === false && (
                <div className="mt-5 flex max-w-md flex-col items-center gap-2 rounded-lg border border-status-warn/40 bg-card px-4 py-3 text-left text-xs text-muted-foreground sm:flex-row sm:justify-between">
                  <span>
                    Ollama unter <code className="text-foreground">{settings.ollamaUrl}</code> nicht
                    erreichbar.
                  </span>
                  <Button asChild size="sm" variant="default" className="shrink-0">
                    <Link to="/setup">Einrichtung öffnen</Link>
                  </Button>
                </div>
              )}

              <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendText(prompt)}
                    className="rounded-lg border border-border bg-card/70 px-3.5 py-3 text-left text-xs leading-relaxed text-foreground transition-colors hover:border-primary/60 hover:bg-card cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            renderedMessages.map((msg) => (
              <Message key={msg.id} from={msg.role}>
                <MessageContent
                  className={
                    msg.role === "user"
                      ? "group-[.is-user]:border group-[.is-user]:border-chat-user-border group-[.is-user]:bg-chat-user group-[.is-user]:text-chat-user-foreground"
                      : "w-full bg-transparent px-0 py-0 text-foreground"
                  }
                >
                  {msg.parts.map((part, idx) => {
                    if (part.type === "text") {
                      return msg.role === "assistant" ? (
                        <MessageResponse key={`${msg.id}-t-${idx}`}>{part.text}</MessageResponse>
                      ) : (
                        <p
                          key={`${msg.id}-t-${idx}`}
                          className="whitespace-pre-wrap leading-relaxed"
                        >
                          {part.text}
                        </p>
                      );
                    }

                    const label = part.toolName.startsWith("skill_")
                      ? `Fähigkeit: ${part.toolName.slice(6)}`
                      : (TOOL_LABELS[part.toolName] ?? part.toolName);

                    return (
                      <Tool
                        key={part.toolCallId}
                        defaultOpen={false}
                        className="my-1 border-border bg-card/60"
                      >
                        <ToolHeader
                          type="dynamic-tool"
                          toolName={part.toolName}
                          title={label}
                          state={part.state}
                        />
                        <ToolContent>
                          <ToolInput input={part.input} />
                          <ToolOutput output={part.output} errorText={part.errorText} />
                        </ToolContent>
                      </Tool>
                    );
                  })}
                </MessageContent>
              </Message>
            ))
          )}

          {status === "submitted" && (
            <Message from="assistant">
              <MessageContent className="bg-transparent px-0 py-0">
                <Shimmer className="text-sm font-mono">Denkt nach…</Shimmer>
              </MessageContent>
            </Message>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="shrink-0 border-t border-border bg-background/95 px-3 py-3 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <PromptInput
            onSubmit={handlePromptSubmit}
            className="rounded-xl border border-input bg-card shadow-sm"
          >
            <PromptInputTextarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nachricht an Nodus schreiben… (Enter sendet, Shift+Enter Zeilenumbruch)"
              className="min-h-12 max-h-40 px-3.5 py-3 text-sm"
            />
            <PromptInputFooter className="justify-between px-2.5 pb-2">
              <span className="font-mono text-[11px] text-muted-foreground">
                {isGenerating ? "Antwort läuft…" : "Werkzeuge & Lernen aktiv"}
              </span>
              <PromptInputSubmit
                status={status}
                disabled={!isGenerating && !input.trim()}
                onStop={handleStop}
              />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>

      <Sheet open={filesOpen} onOpenChange={setFilesOpen}>
        <SheetContent side="right" className="w-full max-w-xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Projektdateien ({files.length})</SheetTitle>
            <SheetDescription>
              Vom Agenten erzeugte Skripte und Dateien für diesen Chat.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4 flex justify-end">
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => void downloadWorkspaceZip(files, `nodus-${threadId}.zip`)}
            >
              <DownloadIcon className="size-4" />
              Als ZIP herunterladen
            </Button>
          </div>
          <div className="mt-4 space-y-4">
            {files.map((file) => (
              <div key={file.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
                  <span>{file.path}</span>
                  <span>{file.content.length} Zeichen</span>
                </div>
                <CodeBlock code={file.content} language={file.language as "lua"} />
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
