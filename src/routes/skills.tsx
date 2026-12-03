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
import { useLanguage } from "@/lib/i18n";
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
  const { t } = useLanguage();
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
    toast.success(t.skills.toastDeleted);
  };

  const handleTest = async (skill: SkillRecord) => {
    const res = await runSandboxedCode(skill.code, {}, 3000);
    setTestOutput((prev) => ({
      ...prev,
      [skill.id]: res.ok
        ? `OK (${res.durationMs} ms): ${JSON.stringify(res.result ?? res.logs)}`
        : `${t.skills.errorPrefix}: ${res.error ?? t.skills.unknownError}`,
    }));
  };

  const handleCreate = async () => {
    const cleanName = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_");
    if (!cleanName || !description.trim() || !code.trim()) {
      toast.error(t.skills.toastMissingFields);
      return;
    }
    const test = await runSandboxedCode(code, {}, 3000);
    if (!test.ok) {
      toast.error(t.skills.toastSandboxFailed(test.error ?? t.skills.unknownError));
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
    toast.success(t.skills.toastCreated(cleanName));
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t.skills.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t.skills.subtitle}</p>
          </div>
          <Button onClick={() => setCreating((v) => !v)} className="gap-1.5 shrink-0">
            <PlusIcon className="size-4" />
            {creating ? t.skills.cancelBtn : t.skills.createBtn}
          </Button>
        </div>

        {creating && (
          <div className="space-y-3 rounded-lg border border-border bg-card p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.skills.namePlaceholder}
              />
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.skills.descPlaceholder}
              />
            </div>
            <Textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={5}
              className="font-mono text-xs"
              placeholder={t.skills.codePlaceholder}
            />
            <div className="flex justify-end">
              <Button onClick={() => void handleCreate()}>{t.skills.testAndSaveBtn}</Button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {skills.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              {t.skills.empty}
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
                        {skill.enabled ? t.skills.activeBadge : t.skills.offBadge}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{skill.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={skill.enabled}
                      aria-label={t.skills.toggleLabel(skill.name)}
                      onCheckedChange={(checked) => void handleToggle(skill, checked)}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      className="gap-1"
                      onClick={() => void handleTest(skill)}
                    >
                      <PlayIcon className="size-3.5" />
                      {t.skills.testBtn}
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t.skills.deleteLabel(skill.name)}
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
