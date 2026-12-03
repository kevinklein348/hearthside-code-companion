import { createFileRoute } from "@tanstack/react-router";
import { CpuIcon, PlayIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { CodeBlock } from "@/components/ai-elements/code-block";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createId, getDb, notifyDataChanged, type SkillRecord } from "@/lib/db";
import { runSandboxedCode } from "@/lib/sandbox";

export const Route = createFileRoute("/skills")({
  head: () => ({
    meta: [
      { title: "Fähigkeiten – Nodus" },
      {
        name: "description",
        content: "Selbstgelernte Werkzeuge von Nodus prüfen, testen, umschalten oder löschen.",
      },
      { property: "og:title", content: "Fähigkeiten – Nodus" },
      {
        property: "og:description",
        content: "Selbstgelernte Werkzeuge von Nodus prüfen, testen, umschalten oder löschen.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SkillsPage,
});

function SkillsPage() {
  const [skills, setSkills] = useState<SkillRecord[]>([]);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState(
    "const betrag = Number(args.betrag ?? 10);\nreturn { euro: betrag, usd: Number((betrag * 1.08).toFixed(2)) };",
  );
  const [testOutput, setTestOutput] = useState<Record<string, string>>({});

  const reload = useCallback(async () => {
    if (typeof window === "undefined") return;
    const list = await getDb().skills.orderBy("updatedAt").reverse().toArray();
    setSkills(list);
  }, []);

  useEffect(() => {
    void reload();
    const onData = () => void reload();
    window.addEventListener("nodus:data-changed", onData);
    return () => window.removeEventListener("nodus:data-changed", onData);
  }, [reload]);

  const handleToggle = async (skill: SkillRecord, enabled: boolean) => {
    await getDb().skills.put({ ...skill, enabled, updatedAt: Date.now() });
    notifyDataChanged();
  };

  const handleDelete = async (id: string) => {
    await getDb().skills.delete(id);
    notifyDataChanged();
    toast.success("Fähigkeit gelöscht.");
  };

  const handleTest = async (skill: SkillRecord) => {
    const res = await runSandboxedCode(skill.code, {}, 3000);
    setTestOutput((prev) => ({
      ...prev,
      [skill.id]: res.ok
        ? `OK (${res.durationMs} ms): ${JSON.stringify(res.result ?? res.logs)}`
        : `Fehler: ${res.error ?? "Unbekannt"}`,
    }));
  };

  const handleCreate = async () => {
    const cleanName = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_");
    if (!cleanName || !description.trim() || !code.trim()) {
      toast.error("Name, Beschreibung und Code ausfüllen.");
      return;
    }
    const test = await runSandboxedCode(code, {}, 3000);
    if (!test.ok) {
      toast.error(`Sandbox-Test fehlgeschlagen: ${test.error}`);
      return;
    }
    const now = Date.now();
    await getDb().skills.put({
      id: createId("skill"),
      name: cleanName,
      description: description.trim(),
      parametersJson: JSON.stringify({ type: "object", properties: {} }, null, 2),
      code,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    });
    setName("");
    setDescription("");
    setCreating(false);
    notifyDataChanged();
    toast.success(`Fähigkeit „${cleanName}“ getestet und gespeichert.`);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Selbstgelernte Fähigkeiten</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Werkzeuge, die Nodus selbst programmiert hat – laufen abgeschottet im Browser-Worker
              mit 3s-Zeitlimit.
            </p>
          </div>
          <Button onClick={() => setCreating((v) => !v)} className="gap-1.5 shrink-0">
            <PlusIcon className="size-4" />
            {creating ? "Abbrechen" : "Eigene anlegen"}
          </Button>
        </div>

        {creating && (
          <div className="space-y-3 rounded-lg border border-border bg-card p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name, z. B. waehrung_umrechnen"
              />
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Kurzbeschreibung für das Modell"
              />
            </div>
            <Textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={5}
              className="font-mono text-xs"
              placeholder="JavaScript-Code mit Zugriff auf args und return …"
            />
            <div className="flex justify-end">
              <Button onClick={() => void handleCreate()}>Testen & speichern</Button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {skills.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Noch keine gelernten Fähigkeiten. Schreib im Chat z. B.: „Bring dir eine Fähigkeit
              bei, die Roblox-Studs in Meter umrechnet.“
            </div>
          ) : (
            skills.map((skill) => (
              <div key={skill.id} className="space-y-3 rounded-lg border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CpuIcon className="size-4 text-primary" />
                      <span className="font-mono text-sm font-medium">{skill.name}</span>
                      <Badge
                        variant={skill.enabled ? "default" : "secondary"}
                        className="text-[11px]"
                      >
                        {skill.enabled ? "Aktiv" : "Aus"}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{skill.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={skill.enabled}
                      aria-label={`${skill.name} umschalten`}
                      onCheckedChange={(checked) => void handleToggle(skill, checked)}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      className="gap-1"
                      onClick={() => void handleTest(skill)}
                    >
                      <PlayIcon className="size-3.5" />
                      Test
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`${skill.name} löschen`}
                      onClick={() => void handleDelete(skill.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2Icon className="size-4" />
                    </Button>
                  </div>
                </div>

                <CodeBlock code={skill.code} language="javascript" />

                {testOutput[skill.id] && (
                  <div className="rounded-md bg-muted/60 px-3 py-2 font-mono text-xs text-foreground">
                    {testOutput[skill.id]}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
