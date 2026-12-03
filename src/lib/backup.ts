import JSZip from "jszip";
import {
  getDb,
  notifyDataChanged,
  type ChunkRecord,
  type DocumentRecord,
  type MemoryRecord,
  type MessageRecord,
  type NoteRecord,
  type SkillRecord,
  type TaskRecord,
  type ThreadRecord,
  type WorkspaceFileRecord,
} from "./db";
import { loadSettings, resetSettings, saveSettings, type AgentSettings } from "./settings";

export interface NodusBackupPayload {
  version: 1;
  exportedAt: string;
  settings: AgentSettings;
  threads: ThreadRecord[];
  messages: MessageRecord[];
  memories: MemoryRecord[];
  documents: DocumentRecord[];
  chunks: ChunkRecord[];
  notes: NoteRecord[];
  tasks: TaskRecord[];
  skills: SkillRecord[];
  files: WorkspaceFileRecord[];
}

export async function exportFullBackup(): Promise<void> {
  const db = getDb();
  const [threads, messages, memories, documents, chunks, notes, tasks, skills, files] =
    await Promise.all([
      db.threads.toArray(),
      db.messages.toArray(),
      db.memories.toArray(),
      db.documents.toArray(),
      db.chunks.toArray(),
      db.notes.toArray(),
      db.tasks.toArray(),
      db.skills.toArray(),
      db.files.toArray(),
    ]);

  const payload: NodusBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    threads,
    messages,
    memories,
    documents,
    chunks,
    notes,
    tasks,
    skills,
    files,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  triggerBlobDownload(blob, `nodus-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export async function importFullBackup(
  file: File,
): Promise<{ threads: number; memories: number; skills: number }> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<NodusBackupPayload>;
  if (parsed.version !== 1 || !Array.isArray(parsed.threads)) {
    throw new Error("Ungültige Backup-Datei (erwartetes Nodus-Format v1).");
  }

  const db = getDb();
  await db.transaction(
    "rw",
    [
      db.threads,
      db.messages,
      db.memories,
      db.documents,
      db.chunks,
      db.notes,
      db.tasks,
      db.skills,
      db.files,
    ],
    async () => {
      await Promise.all([
        db.threads.clear(),
        db.messages.clear(),
        db.memories.clear(),
        db.documents.clear(),
        db.chunks.clear(),
        db.notes.clear(),
        db.tasks.clear(),
        db.skills.clear(),
        db.files.clear(),
      ]);
      if (parsed.threads?.length) await db.threads.bulkPut(parsed.threads);
      if (parsed.messages?.length) await db.messages.bulkPut(parsed.messages);
      if (parsed.memories?.length) await db.memories.bulkPut(parsed.memories);
      if (parsed.documents?.length) await db.documents.bulkPut(parsed.documents);
      if (parsed.chunks?.length) await db.chunks.bulkPut(parsed.chunks);
      if (parsed.notes?.length) await db.notes.bulkPut(parsed.notes);
      if (parsed.tasks?.length) await db.tasks.bulkPut(parsed.tasks);
      if (parsed.skills?.length) await db.skills.bulkPut(parsed.skills);
      if (parsed.files?.length) await db.files.bulkPut(parsed.files);
    },
  );

  if (parsed.settings) {
    saveSettings(parsed.settings);
  }
  notifyDataChanged();
  return {
    threads: parsed.threads.length,
    memories: parsed.memories?.length ?? 0,
    skills: parsed.skills?.length ?? 0,
  };
}

export async function wipeAllLocalData(): Promise<void> {
  const db = getDb();
  await db.transaction(
    "rw",
    [
      db.threads,
      db.messages,
      db.memories,
      db.documents,
      db.chunks,
      db.notes,
      db.tasks,
      db.skills,
      db.files,
    ],
    async () => {
      await Promise.all([
        db.threads.clear(),
        db.messages.clear(),
        db.memories.clear(),
        db.documents.clear(),
        db.chunks.clear(),
        db.notes.clear(),
        db.tasks.clear(),
        db.skills.clear(),
        db.files.clear(),
      ]);
    },
  );
  resetSettings();
  notifyDataChanged();
}

export async function downloadWorkspaceZip(
  files: WorkspaceFileRecord[],
  archiveName = "nodus-projekt.zip",
): Promise<void> {
  const zip = new JSZip();
  for (const file of files) {
    const cleanPath = file.path.replace(/^\/+/, "");
    zip.file(cleanPath, file.content);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  triggerBlobDownload(blob, archiveName);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
