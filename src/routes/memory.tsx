import { createFileRoute } from "@tanstack/react-router";
import { CheckSquareIcon, PlusIcon, SearchIcon, SquareIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  createId,
  getDb,
  notifyDataChanged,
  type MemoryRecord,
  type NoteRecord,
  type TaskRecord,
} from "@/lib/db";
import { searchBM25 } from "@/lib/search";

export const Route = createFileRoute("/memory")({
  head: () => ({
    meta: [
      { title: "Gedächtnis – Nodus" },
      {
        name: "description",
        content: "Verwalte lokal gespeicherte Fakten, Notizen und Aufgaben deines Agenten Nodus.",
      },
      { property: "og:title", content: "Gedächtnis – Nodus" },
      {
        property: "og:description",
        content: "Verwalte lokal gespeicherte Fakten, Notizen und Aufgaben deines Agenten Nodus.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MemoryPage,
});

function MemoryPage() {
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [query, setQuery] = useState("");
  const [newFact, setNewFact] = useState("");
  const [newTags, setNewTags] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [newTaskTitle, setNewTaskTitle] = useState("");

  const reload = useCallback(async () => {
    if (typeof window === "undefined") return;
    const db = getDb();
    const [m, n, t] = await Promise.all([
      db.memories.orderBy("updatedAt").reverse().toArray(),
      db.notes.orderBy("updatedAt").reverse().toArray(),
      db.tasks.orderBy("createdAt").reverse().toArray(),
    ]);
    setMemories(m);
    setNotes(n);
    setTasks(t);
  }, []);

  useEffect(() => {
    void reload();
    const onData = () => void reload();
    window.addEventListener("nodus:data-changed", onData);
    return () => window.removeEventListener("nodus:data-changed", onData);
  }, [reload]);

  const addMemory = async () => {
    const content = newFact.trim();
    if (!content) {
      toast.error("Bitte gib einen Fakt ein.");
      return;
    }
    const tags = newTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const now = Date.now();
    await getDb().memories.put({
      id: createId("mem"),
      content,
      tags,
      importance: 3,
      createdAt: now,
      updatedAt: now,
    });
    setNewFact("");
    setNewTags("");
    notifyDataChanged();
    toast.success("Fakt im lokalen Gedächtnis gespeichert.");
  };

  const saveEdit = async (record: MemoryRecord) => {
    const content = editingText.trim();
    if (!content) return;
    await getDb().memories.put({ ...record, content, updatedAt: Date.now() });
    setEditingId(null);
    notifyDataChanged();
    toast.success("Fakt aktualisiert.");
  };

  const deleteMemory = async (id: string) => {
    await getDb().memories.delete(id);
    notifyDataChanged();
  };

  const addTask = async () => {
    const title = newTaskTitle.trim();
    if (!title) return;
    await getDb().tasks.put({ id: createId("task"), title, done: false, createdAt: Date.now() });
    setNewTaskTitle("");
    notifyDataChanged();
  };

  const toggleTask = async (task: TaskRecord) => {
    await getDb().tasks.put({ ...task, done: !task.done });
    notifyDataChanged();
  };

  const deleteTask = async (id: string) => {
    await getDb().tasks.delete(id);
    notifyDataChanged();
  };

  const deleteNote = async (id: string) => {
    await getDb().notes.delete(id);
    notifyDataChanged();
  };

  const visibleMemories = query.trim()
    ? searchBM25(
        memories.map((m) => ({ id: m.id, text: `${m.content} ${m.tags.join(" ")}`, record: m })),
        query,
        50,
      ).map((r) => r.item.record)
    : memories;

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Gedächtnis & Arbeitsnotizen</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Alles, was Nodus über dich gelernt hat – bleibt ausschließlich in deinem Browser.
          </p>
        </div>

        <Tabs defaultValue="memories" className="space-y-4">
          <TabsList>
            <TabsTrigger value="memories">Fakten ({memories.length})</TabsTrigger>
            <TabsTrigger value="tasks">Aufgaben ({tasks.length})</TabsTrigger>
            <TabsTrigger value="notes">Notizen ({notes.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="memories" className="space-y-4">
            <div className="space-y-2.5 rounded-lg border border-border bg-card p-4">
              <Textarea
                value={newFact}
                onChange={(e) => setNewFact(e.target.value)}
                placeholder="Neuer Fakt, z. B.: Leon entwickelt Roblox-Spiele in Lua."
                rows={2}
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="Stichwörter (optional, mit Komma getrennt)"
                />
                <Button onClick={() => void addMemory()} className="gap-1.5 shrink-0">
                  <PlusIcon className="size-4" />
                  Merken
                </Button>
              </div>
            </div>

            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Gedächtnis durchsuchen…"
                className="pl-9"
              />
            </div>

            <div className="space-y-2">
              {visibleMemories.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  Noch keine Fakten gespeichert. Sag Nodus im Chat einfach „Merk dir …“ oder füge
                  oben einen Eintrag hinzu.
                </p>
              ) : (
                visibleMemories.map((mem) => (
                  <div
                    key={mem.id}
                    className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3.5"
                  >
                    {editingId === mem.id ? (
                      <div className="space-y-2">
                        <Textarea
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          rows={2}
                        />
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                            Abbrechen
                          </Button>
                          <Button size="sm" onClick={() => void saveEdit(mem)}>
                            Speichern
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1.5">
                          <p className="text-sm leading-relaxed">{mem.content}</p>
                          {mem.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {mem.tags.map((tag) => (
                                <Badge
                                  key={tag}
                                  variant="secondary"
                                  className="font-mono text-[11px]"
                                >
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingId(mem.id);
                              setEditingText(mem.content);
                            }}
                          >
                            Bearbeiten
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label="Fakt löschen"
                            onClick={() => void deleteMemory(mem.id)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2Icon className="size-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="tasks" className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Neue Aufgabe hinzufügen…"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void addTask();
                }}
              />
              <Button onClick={() => void addTask()}>Hinzufügen</Button>
            </div>
            <div className="space-y-2">
              {tasks.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  Keine Aufgaben vorhanden.
                </p>
              ) : (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => void toggleTask(task)}
                      className="flex flex-1 items-center gap-2.5 text-left text-sm cursor-pointer"
                    >
                      {task.done ? (
                        <CheckSquareIcon className="size-4 shrink-0 text-primary" />
                      ) : (
                        <SquareIcon className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className={task.done ? "line-through text-muted-foreground" : ""}>
                        {task.title}
                      </span>
                    </button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Aufgabe löschen"
                      onClick={() => void deleteTask(task.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="notes" className="space-y-2">
            {notes.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Noch keine Notizen. Bitte Nodus im Chat, eine Notiz zu speichern.
              </p>
            ) : (
              notes.map((note) => (
                <div key={note.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-medium text-sm">{note.title}</h3>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Notiz löschen"
                      onClick={() => void deleteNote(note.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">
                    {note.content}
                  </p>
                </div>
              ))
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
