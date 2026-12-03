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
import { useLanguage } from "@/lib/i18n";
import { fetchOllamaModels, type OllamaModelInfo } from "@/lib/llm";
import { checkPcBridge, downloadPcBridgeScript } from "@/lib/pc-bridge";
import {
  DEFAULT_SETTINGS,
  getDefaultSystemPrompt,
  loadSettings,
  saveSettings,
  type AgentSettings,
  type AppLanguage,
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
  const { language, setLanguage, t } = useLanguage();
  const [form, setForm] = useState<AgentSettings>(DEFAULT_SETTINGS);
  const [models, setModels] = useState<OllamaModelInfo[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const sync = () => setForm(loadSettings());
    sync();
    window.addEventListener("nodus:settings-changed", sync);
    return () => window.removeEventListener("nodus:settings-changed", sync);
  }, []);

  const updateField = <K extends keyof AgentSettings>(key: K, value: AgentSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    saveSettings(form);
    toast.success(t.settings.toastSaved);
  };

  const handleLoadModels = async () => {
    setLoadingModels(true);
    try {
      const list = await fetchOllamaModels(form.ollamaUrl, form.ollamaApiKey);
      setModels(list);
      if (list.length === 0) {
        toast.info(t.settings.toastNoModels);
      } else {
        toast.success(t.settings.toastModelsLoaded(list.length));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.settings.toastOllamaError);
    } finally {
      setLoadingModels(false);
    }
  };

  const handleTestBridge = async () => {
    const res = await checkPcBridge(form.pcBridgeUrl, form.pcBridgeToken);
    if (res.ok) {
      setBridgeStatus(t.settings.bridgeConnected(res.platform ?? "PC", res.cwd ?? ""));
      toast.success(t.settings.toastBridgeOk);
    } else {
      setBridgeStatus(t.settings.bridgeUnavailable(res.error ?? t.settings.unknownError));
      toast.error(res.error ?? t.settings.toastBridgeErr);
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const summary = await importFullBackup(file);
      setForm(loadSettings());
      toast.success(
        t.settings.toastImported(summary.threads, summary.memories, summary.skills),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.settings.toastImportFailed);
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const handleWipe = async () => {
    await wipeAllLocalData();
    setForm(loadSettings());
    toast.success(t.settings.toastWiped);
    await navigate({ to: "/" });
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t.settings.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t.settings.subtitle}</p>
          </div>
          <Button onClick={handleSave}>{t.settings.saveBtn}</Button>
        </div>

        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div>
            <h2 className="font-medium text-base">{t.settings.languageSection}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{t.settings.languageDesc}</p>
          </div>
          <div className="space-y-1.5 max-w-xs">
            <Label htmlFor="app-language">{t.settings.languageLabel}</Label>
            <Select
              value={language}
              onValueChange={(val) => {
                const nextLang = val as AppLanguage;
                setLanguage(nextLang);
                updateField("language", nextLang);
              }}
            >
              <SelectTrigger id="app-language">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="de">{t.settings.langDe}</SelectItem>
                <SelectItem value="en">{t.settings.langEn}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
          <h2 className="font-medium text-base">{t.settings.modelSection}</h2>
          <div className="space-y-1.5">
            <Label htmlFor="provider">{t.settings.providerLabel}</Label>
            <Select
              value={form.provider}
              onValueChange={(val) => updateField("provider", val as ProviderKind)}
            >
              <SelectTrigger id="provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ollama">{t.settings.providerOllama}</SelectItem>
                <SelectItem value="openai-compatible">
                  {t.settings.providerOpenai}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {form.provider === "ollama" ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ollama-url">{t.settings.ollamaUrlLabel}</Label>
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
                    {t.settings.loadModelsBtn}
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ollama-key">{t.settings.ollamaKeyLabel}</Label>
                <Input
                  id="ollama-key"
                  type="password"
                  value={form.ollamaApiKey}
                  onChange={(e) => updateField("ollamaApiKey", e.target.value)}
                  placeholder={t.settings.ollamaKeyPlaceholder}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ollama-model">{t.settings.activeModelLabel}</Label>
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
                  <div className="text-sm font-medium">{t.settings.embeddingsTitle}</div>
                  <p className="text-xs text-muted-foreground">
                    {t.settings.embeddingsDescPre}
                    <code>nomic-embed-text</code>
                    {t.settings.embeddingsDescPost}
                  </p>
                </div>
                <Switch
                  checked={form.useEmbeddings}
                  onCheckedChange={(v) => updateField("useEmbeddings", v)}
                />
              </div>
              {form.useEmbeddings && (
                <div className="space-y-1.5">
                  <Label htmlFor="embed-model">{t.settings.embeddingModelLabel}</Label>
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
                <Label htmlFor="oai-url">{t.settings.openaiUrlLabel}</Label>
                <Input
                  id="oai-url"
                  value={form.openaiBaseUrl}
                  onChange={(e) => updateField("openaiBaseUrl", e.target.value)}
                  placeholder="https://api.openai.com/v1"
                  className="font-mono text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="oai-key">{t.settings.openaiKeyLabel}</Label>
                <Input
                  id="oai-key"
                  type="password"
                  value={form.openaiApiKey}
                  onChange={(e) => updateField("openaiApiKey", e.target.value)}
                  placeholder="sk-..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="oai-model">{t.settings.openaiModelLabel}</Label>
                <Input
                  id="oai-model"
                  value={form.openaiModel}
                  onChange={(e) => updateField("openaiModel", e.target.value)}
                  placeholder={t.settings.openaiModelPlaceholder}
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
                <span>{t.settings.bridgeSection}</span>
              </div>
              <p className="text-xs text-muted-foreground">{t.settings.bridgeDesc}</p>
            </div>
            <Switch
              checked={form.pcBridgeEnabled}
              onCheckedChange={(v) => updateField("pcBridgeEnabled", v)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bridge-url">{t.settings.bridgeUrlLabel}</Label>
              <Input
                id="bridge-url"
                value={form.pcBridgeUrl}
                onChange={(e) => updateField("pcBridgeUrl", e.target.value)}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bridge-token">{t.settings.bridgeTokenLabel}</Label>
              <div className="flex gap-2">
                <Input
                  id="bridge-token"
                  type="password"
                  value={form.pcBridgeToken}
                  onChange={(e) => updateField("pcBridgeToken", e.target.value)}
                  placeholder={t.settings.bridgeTokenPlaceholder}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateField("pcBridgeToken", createId("nodus"))}
                >
                  {t.settings.newTokenBtn}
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
              {t.settings.downloadBridgeBtn}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleTestBridge()}
            >
              {t.settings.testBridgeBtn}
            </Button>
            {bridgeStatus && (
              <span className="font-mono text-xs text-muted-foreground">{bridgeStatus}</span>
            )}
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-medium text-base">{t.settings.personalitySection}</h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => updateField("systemPrompt", getDefaultSystemPrompt(language))}
            >
              {t.settings.resetPromptBtn}
            </Button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sys-prompt">{t.settings.systemPromptLabel}</Label>
            <Textarea
              id="sys-prompt"
              value={form.systemPrompt}
              onChange={(e) => updateField("systemPrompt", e.target.value)}
              rows={6}
              className="text-sm"
            />
          </div>
          <div className="space-y-1.5 max-w-xs">
            <Label htmlFor="max-steps">{t.settings.maxStepsLabel}</Label>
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
          <h2 className="font-medium text-base">{t.settings.backupSection}</h2>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" className="gap-1.5" onClick={() => void exportFullBackup()}>
              <DownloadIcon className="size-4" />
              {t.settings.exportBtn}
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
              {t.settings.importBtn}
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="gap-1.5">
                  <Trash2Icon className="size-4" />
                  {t.settings.wipeBtn}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t.settings.wipeDialogTitle}</AlertDialogTitle>
                  <AlertDialogDescription>{t.settings.wipeDialogDesc}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t.settings.wipeCancel}</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void handleWipe()}>
                    {t.settings.wipeConfirm}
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
