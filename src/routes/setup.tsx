import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CloudIcon,
  CopyIcon,
  DownloadIcon,
  LaptopIcon,
  PlugZapIcon,
  ShieldCheckIcon,
  TerminalIcon,
  XCircleIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createId, ensureInitialThread, notifyDataChanged } from "@/lib/db";
import {
  DESKTOP_APP_DOWNLOAD_URL,
  DESKTOP_APP_FILE_NAME,
  SOURCE_ZIP_DOWNLOAD_URL,
  SOURCE_ZIP_FILE_NAME,
} from "@/lib/downloads";
import { useLanguage } from "@/lib/i18n";
import { fetchOllamaModels, type OllamaModelInfo } from "@/lib/llm";
import { checkPcBridge, downloadPcBridgeScript } from "@/lib/pc-bridge";
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type AgentSettings } from "@/lib/settings";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "Einrichtung – Nodus" },
      {
        name: "description",
        content:
          "Schritt-für-Schritt-Anleitung für Ollama, Cloud-GPU-Server und die optionale lokale PC-Brücke.",
      },
      { property: "og:title", content: "Einrichtung – Nodus" },
      {
        property: "og:description",
        content:
          "Schritt-für-Schritt-Anleitung für Ollama, Cloud-GPU-Server und die optionale lokale PC-Brücke.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SetupPage,
});

function CopyCommand({ command }: { command: string }) {
  const { t } = useLanguage();
  const copy = () => {
    void navigator.clipboard.writeText(command);
    toast.success(t.setup.toastCopied);
  };
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 font-mono text-xs">
      <code className="overflow-x-auto whitespace-nowrap">{command}</code>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={copy}
        aria-label={t.setup.copyCommandLabel}
      >
        <CopyIcon className="size-3.5" />
      </Button>
    </div>
  );
}

function SetupPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [settings, setSettings] = useState<AgentSettings>(DEFAULT_SETTINGS);
  const [testing, setTesting] = useState(false);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [models, setModels] = useState<OllamaModelInfo[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [bridgeMsg, setBridgeMsg] = useState<string | null>(null);
  const [isRemoteHttps, setIsRemoteHttps] = useState(false);

  useEffect(() => {
    setSettings(loadSettings());
    setIsRemoteHttps(
      window.location.protocol === "https:" &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1",
    );
  }, []);

  const openChat = async () => {
    const thread = await ensureInitialThread(t.nav.newChat);
    notifyDataChanged();
    await navigate({ to: "/chat/$threadId", params: { threadId: thread.id } });
  };

  const runTest = async () => {
    setTesting(true);
    setErrorText(null);
    try {
      const list = await fetchOllamaModels(settings.ollamaUrl, settings.ollamaApiKey);
      setModels(list);
      setConnected(true);
      saveSettings(settings);
      toast.success(t.setup.toastConnected(list.length));
    } catch (err) {
      setConnected(false);
      setErrorText(
        err instanceof Error ? err.message : t.setup.toastNoOllama,
      );
    } finally {
      setTesting(false);
    }
  };

  const pickModel = (modelName: string) => {
    const next = { ...settings, provider: "ollama" as const, ollamaModel: modelName };
    setSettings(next);
    saveSettings(next);
    toast.success(t.setup.toastModelActive(modelName));
  };

  const prepareAndDownloadBridge = () => {
    let token = settings.pcBridgeToken.trim();
    if (!token) {
      token = createId("nodus");
      const next = { ...settings, pcBridgeToken: token, pcBridgeEnabled: true };
      setSettings(next);
      saveSettings(next);
    }
    downloadPcBridgeScript(token);
    toast.success(t.setup.toastBridgeDownloaded);
  };

  const testBridge = async () => {
    const res = await checkPcBridge(settings.pcBridgeUrl, settings.pcBridgeToken);
    if (res.ok) {
      const next = { ...settings, pcBridgeEnabled: true };
      setSettings(next);
      saveSettings(next);
      setBridgeMsg(t.setup.bridgeConnectedMsg(res.platform ?? "PC", res.cwd ?? ""));
      toast.success(t.setup.toastBridgeActive);
    } else {
      setBridgeMsg(t.setup.bridgeErrorMsg(res.error ?? t.setup.bridgeFallbackErr));
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.setup.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t.setup.subtitle}</p>
        </div>

        <div className="space-y-4 rounded-lg border border-primary/40 bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LaptopIcon className="size-4 text-primary" />
              <h2 className="font-medium text-base">{t.setup.recommendedTitle}</h2>
            </div>
            <Badge variant="outline" className="border-status-ok/40 font-mono text-status-ok">
              {t.setup.noTunnelBadge}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {t.setup.recommendedDesc1}
            <code>https://</code>
            {t.setup.recommendedDesc2}
            <code>http://localhost</code>
            {t.setup.recommendedDesc3}
            <code>http://localhost:8080</code>
            {t.setup.recommendedDesc4}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" className="gap-1.5">
              <a href={DESKTOP_APP_DOWNLOAD_URL} download={DESKTOP_APP_FILE_NAME}>
                <DownloadIcon className="size-4" />
                {t.setup.desktopBtn}
              </a>
            </Button>
            <Button asChild size="sm" variant="outline" className="gap-1.5">
              <a href={SOURCE_ZIP_DOWNLOAD_URL} download={SOURCE_ZIP_FILE_NAME}>
                <DownloadIcon className="size-4" />
                {t.setup.downloadZipBtn}
              </a>
            </Button>
            <span className="text-xs text-muted-foreground">{t.setup.zipIncludes}</span>
          </div>
          <p className="text-xs text-muted-foreground">{t.setup.desktopNote}</p>
          <Tabs defaultValue="win-local">
            <TabsList>
              <TabsTrigger value="win-local">Windows</TabsTrigger>
              <TabsTrigger value="mac-local">macOS / Linux</TabsTrigger>
            </TabsList>
            <TabsContent value="win-local" className="mt-2 space-y-2 text-xs text-muted-foreground">
              <p>
                {t.setup.winStep1Pre}
                <strong>Node.js (LTS)</strong>
                {t.setup.winStep1Post}
                <a
                  href="https://nodejs.org"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline underline-offset-2"
                >
                  nodejs.org
                </a>
                .
              </p>
              <p>
                {t.setup.winStep2Pre}
                <code>nodus-lokal.zip</code>
                {t.setup.winStep2Mid}
                <strong>START_WINDOWS.bat</strong>
                {t.setup.winStep2Post}
                <code>http://localhost:8080</code>.
              </p>
            </TabsContent>
            <TabsContent value="mac-local" className="mt-2 space-y-2 text-xs text-muted-foreground">
              <p>
                {t.setup.macStep1Pre}
                <strong>Node.js (LTS)</strong>
                {t.setup.macStep1Mid}
                <a
                  href="https://nodejs.org"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline underline-offset-2"
                >
                  nodejs.org
                </a>
                {t.setup.macStep1Post}
              </p>
              <p>
                {t.setup.macStep2Pre}
                <code>nodus-lokal.zip</code>
                {t.setup.macStep2Post}
              </p>
              <CopyCommand command="chmod +x START_MAC_LINUX.command && ./START_MAC_LINUX.command" />
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Badge className="font-mono">1</Badge>
            <h2 className="font-medium text-base">{t.setup.step1Title}</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {t.setup.step1DescPre}
            <code className="text-foreground">ollama.com</code>
            {t.setup.step1DescPost}
          </p>
          <div className="space-y-2">
            <CopyCommand command="ollama pull qwen2.5-coder:7b" />
            <CopyCommand command="ollama pull qwen2.5-coder:14b" />
          </div>
          <p className="text-xs text-muted-foreground">
            {t.setup.step1Note1}
            <code>ollama pull llama3.2:3b</code>
            {t.setup.step1Note2}
            <code>ollama pull nomic-embed-text</code>.
          </p>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Badge className="font-mono">2</Badge>
            <h2 className="font-medium text-base">{t.setup.step2Title}</h2>
          </div>
          <p className="text-sm text-muted-foreground">{t.setup.step2Desc}</p>
          <Tabs defaultValue="windows">
            <TabsList>
              <TabsTrigger value="windows">{t.setup.tabWindows}</TabsTrigger>
              <TabsTrigger value="mac">{t.setup.tabMac}</TabsTrigger>
              <TabsTrigger value="linux">{t.setup.tabLinux}</TabsTrigger>
            </TabsList>
            <TabsContent value="windows" className="mt-2 space-y-2">
              <CopyCommand command='setx OLLAMA_ORIGINS "*"' />
              <p className="text-xs text-muted-foreground">
                {t.setup.winRestartPre}
                <strong>Quit Ollama</strong>
                {t.setup.winRestartPost}
              </p>
            </TabsContent>
            <TabsContent value="mac" className="mt-2 space-y-2">
              <CopyCommand command='launchctl setenv OLLAMA_ORIGINS "*"' />
              <p className="text-xs text-muted-foreground">{t.setup.macRestart}</p>
            </TabsContent>
            <TabsContent value="linux" className="mt-2 space-y-2">
              <CopyCommand command='OLLAMA_ORIGINS="*" OLLAMA_HOST=0.0.0.0:11434 ollama serve' />
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Badge className="font-mono">3</Badge>
            <h2 className="font-medium text-base">{t.setup.step3Title}</h2>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={settings.ollamaUrl}
              onChange={(e) => setSettings((prev) => ({ ...prev, ollamaUrl: e.target.value }))}
              placeholder="http://localhost:11434"
              className="font-mono text-xs"
            />
            <Button onClick={() => void runTest()} disabled={testing} className="gap-1.5 shrink-0">
              <PlugZapIcon className="size-4" />
              {testing ? t.setup.testingBtn : t.setup.testBtn}
            </Button>
          </div>

          {isRemoteHttps && settings.ollamaUrl.trim().startsWith("http://localhost") && (
            <div className="flex items-start gap-2 rounded-md border border-status-warn/40 bg-status-warn/10 p-3.5 text-xs text-foreground">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-status-warn" />
              <div className="space-y-1">
                <p className="font-medium">{t.setup.httpsWarnTitle}</p>
                <p className="text-muted-foreground">
                  {t.setup.httpsWarn1}
                  <code>https://</code>
                  {t.setup.httpsWarn2}
                  <code>http://localhost:11434</code>
                  {t.setup.httpsWarn3}
                  <strong>nodus-lokal.zip</strong>
                  {t.setup.httpsWarn4}
                  <code>http://localhost:8080</code>
                  {t.setup.httpsWarn5}
                  <code>https://</code>
                  {t.setup.httpsWarn6}
                </p>
              </div>
            </div>
          )}

          {connected === true && (
            <div className="space-y-3 rounded-md border border-status-ok/40 bg-background p-3.5">
              <div className="flex items-center gap-2 text-sm text-status-ok">
                <CheckCircle2Icon className="size-4" />
                <span>{t.setup.connectedTitle}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {models.map((m) => (
                  <Button
                    key={m.name}
                    size="sm"
                    variant={settings.ollamaModel === m.name ? "default" : "outline"}
                    className="font-mono text-xs"
                    onClick={() => pickModel(m.name)}
                  >
                    {m.name}
                  </Button>
                ))}
              </div>
              <div>
                <Button size="sm" onClick={() => void openChat()}>
                  {t.setup.goToChatBtn}
                </Button>
              </div>
            </div>
          )}

          {connected === false && errorText && (
            <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive">
              <XCircleIcon className="mt-0.5 size-4 shrink-0" />
              <span>{errorText}</span>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <CloudIcon className="size-4 text-primary" />
            <h2 className="font-medium text-base">{t.setup.cloudTitle}</h2>
          </div>
          <p className="text-sm text-muted-foreground">{t.setup.cloudDesc}</p>
          <div className="flex items-start gap-2 rounded-md border border-border bg-background p-3 text-xs text-muted-foreground">
            <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-status-ok" />
            <span>
              <strong>{t.setup.cloudPrivacyLabel}</strong>
              {t.setup.cloudPrivacyDesc}
            </span>
          </div>
          <div>
            <Button asChild variant="outline" size="sm">
              <Link to="/settings">{t.setup.toModelSettingsBtn}</Link>
            </Button>
          </div>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <TerminalIcon className="size-4 text-primary" />
            <h2 className="font-medium text-base">{t.setup.bridgeTitle}</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {t.setup.bridgeDescPre}
            <code>127.0.0.1</code>
            {t.setup.bridgeDescPost}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={prepareAndDownloadBridge}
            >
              <DownloadIcon className="size-4" />
              {t.setup.downloadBridgeBtn}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void testBridge()}>
              {t.setup.testBridgeBtn}
            </Button>
          </div>
          <CopyCommand command="node nodus-bridge.mjs" />
          {bridgeMsg && <p className="font-mono text-xs text-muted-foreground">{bridgeMsg}</p>}
        </div>
      </div>
    </div>
  );
}
