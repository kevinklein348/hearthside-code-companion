import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { DownloadIcon, RefreshCwIcon, TerminalIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { exportFullBackup, importFullBackup, wipeAllLocalData } from "@/lib/backup";
import { createId } from "@/lib/db";
import { fetchOllamaModels, type OllamaModelInfo } from "@/lib/llm";
import { checkPcBridge, downloadPcBridgeScript } from "@/lib/pc-bridge";
import {
  DEFAULT_SETTINGS,
  DEFAULT_SYSTEM_PROMPT,
  loadSettings,
  saveSettings,
  type AgentSettings,
  type ProviderKind,
} from "@/lib/settings";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Einstellungen – Nodus" },
      {
        name: "description",
        content:
          "Konfiguriere Ollama, Cloud-Server, Modell, PC-Brücke, Persönlichkeit und lokale Backups.",
      },
      { property: "og:title", content: "Einstellungen – Nodus" },
      {
        property: "og:description",
        content:
          "Konfiguriere Ollama, Cloud-Server, Modell, PC-Brücke, Persönlichkeit und lokale Backups.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<AgentSettings>(DEFAULT_SETTINGS);
  const [models, setModels] = useState<OllamaModelInfo[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(loadSettings());
  }, []);

  const updateField = <K extends keyof AgentSettings>(key: K, value: AgentSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    saveSettings(form);
    toast.success("Einstellungen lokal gespeichert.");
  };

  const handleLoadModels = async () => {
    setLoadingModels(true);
    try {
      const list = await fetchOllamaModels(form.ollamaUrl, form.ollamaApiKey);
      setModels(list);
      if (list.length === 0) {
        toast.info("Ollama erreichbar, aber noch keine Modelle geladen.");
      } else {
        toast.success(`${list.length} Modell(e) geladen.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ollama nicht erreichbar.");
    } finally {
      setLoadingModels(false);
    }
  };

  const handleTestBridge = async () => {
    const res = await checkPcBridge(form.pcBridgeUrl, form.pcBridgeToken);
    if (res.ok) {
      setBridgeStatus(`Verbunden (${res.platform ?? "PC"} · ${res.cwd ?? ""})`);
      toast.success("PC-Brücke verbunden.");
    } else {
      setBridgeStatus(`Nicht erreichbar: ${res.error ?? "Unbekannt"}`);
      toast.error(res.error ?? "PC-Brücke nicht erreichbar.");
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const summary = await importFullBackup(file);
      setForm(loadSettings());
      toast.success(
        `Backup importiert (${summary.threads} Chats, ${summary.memories} Fakten, ${summary.skills} Fähigkeiten).`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import fehlgeschlagen.");
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const handleWipe = async () => {
    await wipeAllLocalData();
    setForm(loadSettings());
    toast.success("Alle lokalen Daten wurden gelöscht.");
    await navigate({ to: "/" });
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Einstellungen</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Alles bleibt nur in deinem Browser gespeichert – keine Lovable-Credits, kein Konto.
            </p>
          </div>
          <Button onClick={handleSave}>Änderungen speichern</Button>
        </div>

        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
          <h2 className="font-medium text-base">KI-Modell & Verbindung</h2>
          <div className="space-y-1.5">
            <Label htmlFor="provider">Anbieter</Label>
            <Select
              value={form.provider}
              onValueChange={(val) => updateField("provider", val as ProviderKind)}
            >
              <SelectTrigger id="provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ollama">
                  Ollama (eigener PC oder eigener Cloud-Server)
                </SelectItem>
                <SelectItem value="openai-compatible">
                  OpenAI-kompatibler Endpunkt (eigener Schlüssel)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.provider === "ollama" ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ollama-url">Ollama-Adresse (PC oder Cloud-Server)</Label>
                <div className="flex gap-2">
                  <Input
                    id="ollama-url"
                    value={form.ollamaUrl}
                    onChange={(e) => updateField("ollamaUrl", e.target.value)}
                    placeholder="http://localhost:11434"
                    className="font-mono text-xs"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void handleLoadModels()}
                    disabled={loadingModels}
                    className="gap-1.5 shrink-0"
                  >
                    <RefreshCwIcon className={loadingModels ? "size-4 animate-spin" : "size-4"} />
                    Modelle laden
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ollama-key">
                  Optionaler Server-Schlüssel (nur für eigenen Cloud-Server)
                </Label>
                <Input
                  id="ollama-key"
                  type="password"
                  value={form.ollamaApiKey}
                  onChange={(e) => updateField("ollamaApiKey", e.target.value)}
                  placeholder="Leer lassen bei lokalem Ollama"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ollama-model">Aktives Modell</Label>
                <Input
                  id="ollama-model"
                  value={form.ollamaModel}
                  onChange={(e) => updateField("ollamaModel", e.target.value)}
                  placeholder="qwen2.5-coder:7b"
                  className="font-mono text-xs"
                />
                {models.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {models.map((m) => (
                      <Button
                        key={m.name}
                        type="button"
                        size="sm"
                        variant={form.ollamaModel === m.name ? "default" : "outline"}
                        className="h-7 font-mono text-xs"
                        onClick={() => updateField("ollamaModel", m.name)}
                      >
                        {m.name}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
                <div>
                  <div className="text-sm font-medium">Ollama-Embeddings für Dokumente nutzen</div>
                  <p className="text-xs text-muted-foreground">
                    Ergänzt die lokale BM25-Suche um Bedeutungs-Suche (z. B. mit{" "}
                    <code>nomic-embed-text</code>).
                  </p>
                </div>
                <Switch
                  checked={form.useEmbeddings}
                  onCheckedChange={(v) => updateField("useEmbeddings", v)}
                />
              </div>
              {form.useEmbeddings && (
                <div className="space-y-1.5">
                  <Label htmlFor="embed-model">Embedding-Modell</Label>
                  <Input
                    id="embed-model"
                    value={form.embeddingModel}
                    onChange={(e) => updateField("embeddingModel", e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="oai-url">API-Basisadresse</Label>
                <Input
                  id="oai-url"
                  value={form.openaiBaseUrl}
                  onChange={(e) => updateField("openaiBaseUrl", e.target.value)}
                  placeholder="https://api.openai.com/v1"
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="oai-key">Eigener API-Schlüssel (nur lokal im Browser)</Label>
                <Input
                  id="oai-key"
                  type="password"
                  value={form.openaiApiKey}
                  onChange={(e) => updateField("openaiApiKey", e.target.value)}
                  placeholder="sk-..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="oai-model">Modellname</Label>
                <Input
                  id="oai-model"
                  value={form.openaiModel}
                  onChange={(e) => updateField("openaiModel", e.target.value)}
                  placeholder="gpt-4o-mini oder vLLM-Modell"
                  className="font-mono text-xs"
                />
              </div>
            </div>
          )}
        </section>

        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 font-medium text-base">
                <TerminalIcon className="size-4 text-primary" />
                <span>Autonome PC-Steuerung (PC-Brücke)</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Erlaubt Nodus über das lokale Helfer-Skript echte Dateien auf deinem PC zu
                bearbeiten und Befehle auszuführen.
              </p>
            </div>
            <Switch
              checked={form.pcBridgeEnabled}
              onCheckedChange={(v) => updateField("pcBridgeEnabled", v)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bridge-url">Brücken-Adresse</Label>
              <Input
                id="bridge-url"
                value={form.pcBridgeUrl}
                onChange={(e) => updateField("pcBridgeUrl", e.target.value)}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bridge-token">Zugangs-Token</Label>
              <div className="flex gap-2">
                <Input
                  id="bridge-token"
                  type="password"
                  value={form.pcBridgeToken}
                  onChange={(e) => updateField("pcBridgeToken", e.target.value)}
                  placeholder="Geheimes Passwort"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateField("pcBridgeToken", createId("nodus"))}
                >
                  Neu
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={() => downloadPcBridgeScript(form.pcBridgeToken)}
            >
              <DownloadIcon className="size-3.5" />
              nodus-bridge.mjs laden
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleTestBridge()}
            >
              Brücke testen
            </Button>
            {bridgeStatus && (
              <span className="font-mono text-xs text-muted-foreground">{bridgeStatus}</span>
            )}
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium text-base">Persönlichkeit & Agent-Schleife</h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => updateField("systemPrompt", DEFAULT_SYSTEM_PROMPT)}
            >
              Standard wiederherstellen
            </Button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sys-prompt">Systemanweisung</Label>
            <Textarea
              id="sys-prompt"
              value={form.systemPrompt}
              onChange={(e) => updateField("systemPrompt", e.target.value)}
              rows={6}
              className="text-sm"
            />
          </div>
          <div className="space-y-1.5 max-w-xs">
            <Label htmlFor="max-steps">Max. Werkzeug-Schritte pro Antwort (1–20)</Label>
            <Input
              id="max-steps"
              type="number"
              min={1}
              max={20}
              value={form.maxSteps}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (Number.isFinite(parsed)) updateField("maxSteps", parsed);
              }}
            />
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
          <h2 className="font-medium text-base">Backup & Datenschutz</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="gap-1.5" onClick={() => void exportFullBackup()}>
              <DownloadIcon className="size-4" />
              Alles als JSON sichern
            </Button>
            <input
              ref={importRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => void handleImport(e.target.files?.[0])}
            />
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => importRef.current?.click()}
            >
              <UploadIcon className="size-4" />
              Backup einspielen
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="gap-1.5">
                  <Trash2Icon className="size-4" />
                  Alles löschen
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Alle lokalen Daten löschen?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Chats, Gedächtnis, Dokumente, Projektdateien, Fähigkeiten und Einstellungen in
                    diesem Browser werden unwiderruflich entfernt.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void handleWipe()}>
                    Endgültig löschen
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </section>
      </div>
    </div>
  );
}
