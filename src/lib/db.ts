import Dexie, { type Table } from "dexie";

export type ToolExecutionState =
  "input-streaming" | "input-available" | "output-available" | "output-error";

export type TextMessagePart = {
  type: "text";
  text: string;
};

export type ToolMessagePart = {
  type: "dynamic-tool";
  toolCallId: string;
  toolName: string;
  state: ToolExecutionState;
  input: Record<string, unknown>;
  output?: unknown;
  errorText?: string;
};

export type AgentMessagePart = TextMessagePart | ToolMessagePart;

export interface ThreadRecord {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface MessageRecord {
  id: string;
  threadId: string;
  role: "user" | "assistant";
  parts: AgentMessagePart[];
  createdAt: number;
}

export interface MemoryRecord {
  id: string;
  content: string;
  tags: string[];
  importance: number;
  createdAt: number;
  updatedAt: number;
}

export interface DocumentRecord {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  chunkCount: number;
  createdAt: number;
}

export interface ChunkRecord {
  id: string;
  documentId: string;
  documentName: string;
  index: number;
  content: string;
  embedding?: number[];
}

export interface NoteRecord {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface TaskRecord {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
}

export interface SkillRecord {
  id: string;
  name: string;
  description: string;
  parametersJson: string;
  code: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceFileRecord {
  id: string;
  threadId: string;
  path: string;
  content: string;
  language: string;
  updatedAt: number;
}

class NodusDatabase extends Dexie {
  threads!: Table<ThreadRecord, string>;
  messages!: Table<MessageRecord, string>;
  memories!: Table<MemoryRecord, string>;
  documents!: Table<DocumentRecord, string>;
  chunks!: Table<ChunkRecord, string>;
  notes!: Table<NoteRecord, string>;
  tasks!: Table<TaskRecord, string>;
  skills!: Table<SkillRecord, string>;
  files!: Table<WorkspaceFileRecord, string>;

  constructor() {
    super("nodus-agent-db");
    this.version(1).stores({
      threads: "id, updatedAt, createdAt",
      messages: "id, threadId, createdAt",
      memories: "id, updatedAt, importance",
      documents: "id, createdAt, name",
      chunks: "id, documentId, index",
      notes: "id, updatedAt, title",
      tasks: "id, done, createdAt",
      skills: "id, &name, enabled, updatedAt",
      files: "id, threadId, [threadId+path], updatedAt",
    });
  }
}

let dbInstance: NodusDatabase | null = null;

export function getDb(): NodusDatabase {
  if (typeof window === "undefined") {
    throw new Error("IndexedDB ist nur im Browser verfügbar.");
  }
  if (!dbInstance) {
    dbInstance = new NodusDatabase();
  }
  return dbInstance;
}

export function createId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

let initThreadPromise: Promise<ThreadRecord> | null = null;

export function ensureInitialThread(defaultTitle = "Neuer Chat"): Promise<ThreadRecord> {
  if (initThreadPromise) return initThreadPromise;
  initThreadPromise = (async () => {
    const db = getDb();
    const existing = await db.threads.orderBy("updatedAt").reverse().first();
    if (existing) return existing;
    const now = Date.now();
    const created: ThreadRecord = {
      id: createId("chat"),
      title: defaultTitle,
      createdAt: now,
      updatedAt: now,
    };
    await db.threads.put(created);
    return created;
  })().finally(() => {
    initThreadPromise = null;
  });
  return initThreadPromise;
}

export async function createNewThread(title = "Neuer Chat"): Promise<ThreadRecord> {
  const db = getDb();
  const now = Date.now();
  const thread: ThreadRecord = {
    id: createId("chat"),
    title,
    createdAt: now,
    updatedAt: now,
  };
  await db.threads.put(thread);
  return thread;
}

export async function deleteThreadCascade(threadId: string): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.threads, db.messages, db.files, async () => {
    await db.messages.where("threadId").equals(threadId).delete();
    await db.files.where("threadId").equals(threadId).delete();
    await db.threads.delete(threadId);
  });
}

export function notifyDataChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("nodus:data-changed"));
  }
}
