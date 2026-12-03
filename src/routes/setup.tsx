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
  const copy = () => {
    void navigator.clipboard.writeText(command);
    toast.success("Befehl kopiert.");
  };
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2 font-mono text-xs">
      <code className="overflow-x-auto whitespace-nowrap">{command}</code>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={copy}
        aria-label="Befehl kopieren"
      >
        <CopyIcon className="size-3.5" />
      </Button>
    </div>
  );
}

function SetupPage() {
  const navigate = useNavigate();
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
    const thread = await ensureInitialThread();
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
      toast.success(`Verbindung steht (${list.length} Modelle gefunden).`);
    } catch (err) {
      setConnected(false);
      setErrorText(
        err instanceof Error
          ? err.message
          : "Keine Antwort von Ollama. Prüfe, ob Ollama läuft und OLLAMA_ORIGINS gesetzt ist.",
      );
    } finally {
      setTesting(false);
    }
  };

  const pickModel = (modelName: string) => {
    const next = { ...settings, provider: "ollama" as const, ollamaModel: modelName };
    setSettings(next);
    saveSettings(next);
    toast.success(`Modell „${modelName}“ aktiviert.`);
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
    toast.success("nodus-bridge.mjs mit deinem Token heruntergeladen.");
  };

  const testBridge = async () => {
    const res = await checkPcBridge(settings.pcBridgeUrl, settings.pcBridgeToken);
    if (res.ok) {
      const next = { ...settings, pcBridgeEnabled: true };
      setSettings(next);
      saveSettings(next);
      setBridgeMsg(`Verbunden mit ${res.platform ?? "PC"} im Ordner ${res.cwd ?? ""}`);
      toast.success("PC-Brücke ist aktiv.");
    } else {
      setBridgeMsg(`Nicht erreichbar: ${res.error ?? "Läuft node nodus-bridge.mjs?"}`);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Einrichtungshilfe</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Komplette Schritt-für-Schritt-Anleitung für alle Nodus-Nutzer: lokal &amp; 100 % anonym
            auf dem eigenen PC oder optional mit einem eigenen Cloud-Modell.
          </p>
        </div>

        <div className="space-y-4 rounded-lg border border-primary/40 bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LaptopIcon className="size-4 text-primary" />
              <h2 className="font-medium text-base">
                Empfohlen: Nodus direkt auf dem eigenen PC starten (100 % anonym)
              </h2>
            </div>
            <Badge variant="outline" className="border-status-ok/40 font-mono text-status-ok">
              Kein Tunnel nötig
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Wenn Nodus über eine <code>https://</code>-Webseite geöffnet wird, blockieren moderne
            Browser (Chrome, Edge, Opera GX) oft den Zugriff auf lokales{" "}
            <code>http://localhost</code>. Wenn du Nodus direkt auf deinem PC startest, läuft alles
            lokal auf <code>http://localhost:8080</code> und verbindet sich ohne Hürden mit Ollama.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" className="gap-1.5">
              <a href="/downloads/nodus-lokal.zip" download="nodus-lokal.zip">
                <DownloadIcon className="size-4" />
                Nodus herunterladen (nodus-lokal.zip)
              </a>
            </Button>
            <span className="text-xs text-muted-foreground">
              Enthält alle Dateien, Start-Skripte &amp; LIESMICH.txt
            </span>
          </div>
          <Tabs defaultValue="win-local">
            <TabsList>
              <TabsTrigger value="win-local">Windows</TabsTrigger>
              <TabsTrigger value="mac-local">macOS / Linux</TabsTrigger>
            </TabsList>
            <TabsContent value="win-local" className="mt-2 space-y-2 text-xs text-muted-foreground">
              <p>
                1. Einmalig <strong>Node.js (LTS)</strong> installieren – entweder über{" "}
                <code>nodejs.org</code> oder per PowerShell:
              </p>
              <CopyCommand command="winget install OpenJS.NodeJS.LTS" />
              <p>
                2. <code>nodus-lokal.zip</code> entpacken und per Doppelklick{" "}
                <strong>START_WINDOWS.bat</strong> ausführen. Danach öffnet sich Nodus auf{" "}
                <code>http://localhost:8080</code>.
              </p>
            </TabsContent>
            <TabsContent value="mac-local" className="mt-2 space-y-2 text-xs text-muted-foreground">
              <p>
                1. Einmalig <strong>Node.js (LTS)</strong> von <code>nodejs.org</code> installieren.
              </p>
              <p>
                2. <code>nodus-lokal.zip</code> entpacken und im entpackten Ordner ausführen:
              </p>
              <CopyCommand command="chmod +x START_MAC_LINUX.command && ./START_MAC_LINUX.command" />
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Badge className="font-mono">1</Badge>
            <h2 className="font-medium text-base">Ollama installieren & Modell laden</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Lade Ollama unter <code className="text-foreground">ollama.com</code> herunter. Für eine
            Grafikkarte mit 8–12 GB VRAM (z. B. RTX 3060) + 16 GB RAM empfehlen wir ein starkes
            7B–14B-Modell mit Werkzeug-Unterstützung:
          </p>
          <div className="space-y-2">
            <CopyCommand command="ollama pull qwen2.5-coder:7b" />
            <CopyCommand command="ollama pull qwen2.5-coder:14b" />
          </div>
          <p className="text-xs text-muted-foreground">
            Für ältere PCs oder Laptops ohne große Grafikkarte eignet sich alternativ{" "}
            <code>ollama pull llama3.2:3b</code>. Optional für Bedeutungs-Suche in Dokumenten:{" "}
            <code>ollama pull nomic-embed-text</code>.
          </p>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Badge className="font-mono">2</Badge>
            <h2 className="font-medium text-base">Browser-Zugriff freigeben (OLLAMA_ORIGINS)</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Damit dein Browser direkt mit Ollama sprechen darf, erlaube einmalig den Zugriff und
            starte Ollama danach neu:
          </p>
          <Tabs defaultValue="windows">
            <TabsList>
              <TabsTrigger value="windows">Windows (PowerShell)</TabsTrigger>
              <TabsTrigger value="mac">macOS</TabsTrigger>
              <TabsTrigger value="linux">Linux / Cloud-Server</TabsTrigger>
            </TabsList>
            <TabsContent value="windows" className="mt-2 space-y-2">
              <CopyCommand command='setx OLLAMA_ORIGINS "*"' />
              <p className="text-xs text-muted-foreground">
                Danach unten rechts in der Windows-Taskleiste per Rechtsklick auf das Lama-Symbol →{" "}
                <strong>Quit Ollama</strong> wählen und Ollama über das Startmenü neu öffnen.
              </p>
            </TabsContent>
            <TabsContent value="mac" className="mt-2 space-y-2">
              <CopyCommand command='launchctl setenv OLLAMA_ORIGINS "*"' />
              <p className="text-xs text-muted-foreground">Danach die Ollama-App neu starten.</p>
            </TabsContent>
            <TabsContent value="linux" className="mt-2 space-y-2">
              <CopyCommand command='OLLAMA_ORIGINS="*" OLLAMA_HOST=0.0.0.0:11434 ollama serve' />
            </TabsContent>
          </Tabs>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Badge className="font-mono">3</Badge>
            <h2 className="font-medium text-base">Verbindung testen</h2>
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
              {testing ? "Prüfe…" : "Verbindung testen"}
            </Button>
          </div>

          {isRemoteHttps && settings.ollamaUrl.trim().startsWith("http://localhost") && (
            <div className="flex items-start gap-2 rounded-md border border-status-warn/40 bg-status-warn/10 p-3.5 text-xs text-foreground">
              <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-status-warn" />
              <div className="space-y-1">
                <p className="font-medium">Hinweis zu HTTPS-Browser-Sperren</p>
                <p className="text-muted-foreground">
                  Du öffnest Nodus gerade über eine <code>https://</code>-Adresse. Viele Browser
                  blockieren von dort Anfragen an <code>http://localhost:11434</code>. Lösung: Lade
                  oben <strong>nodus-lokal.zip</strong> herunter und starte Nodus lokal auf{" "}
                  <code>http://localhost:8080</code> – oder trage hier eine <code>https://</code>
                  -Tunnel-Adresse ein.
                </p>
              </div>
            </div>
          )}

          {connected === true && (
            <div className="space-y-3 rounded-md border border-status-ok/40 bg-background p-3.5">
              <div className="flex items-center gap-2 text-sm text-status-ok">
                <CheckCircle2Icon className="size-4" />
                <span>Ollama ist verbunden! Wähle dein Modell:</span>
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
                  Direkt zum Chat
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
            <h2 className="font-medium text-base">
              Alternative: Cloud-Modelle nutzen (nur wenn gewünscht)
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Wenn dein PC kein lokales Modell ausführen kann, kannst du in den Einstellungen einen
            OpenAI-kompatiblen Anbieter (z. B. Groq, OpenRouter, OpenAI oder deinen eigenen
            Cloud-GPU-Server) verbinden.
          </p>
          <div className="flex items-start gap-2 rounded-md border border-border bg-background p-3 text-xs text-muted-foreground">
            <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-status-ok" />
            <span>
              <strong>Datenschutz-Hinweis:</strong> Solange du lokal mit Ollama arbeitest, bleibt
              alles zu 100 % anonym auf deinem Gerät. Erst mit einem Cloud-Anbieter werden deine
              Chat-Texte an diesen jeweiligen Anbieter übertragen.
            </span>
          </div>
          <div>
            <Button asChild variant="outline" size="sm">
              <Link to="/settings">Zu den Modell-Einstellungen</Link>
            </Button>
          </div>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <TerminalIcon className="size-4 text-primary" />
            <h2 className="font-medium text-base">
              Optional: Autonom auf deinem PC arbeiten (PC-Brücke)
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Browser dürfen aus Sicherheitsgründen keine Programme oder Dateien auf deinem PC direkt
            steuern. Mit diesem kleinen, offenen Node.js-Helfer (läuft nur auf{" "}
            <code>127.0.0.1</code> mit deinem Passwort) kann Nodus in deinem Projektordner Dateien
            bearbeiten, Befehle starten und Programme aufrufen.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={prepareAndDownloadBridge}
            >
              <DownloadIcon className="size-4" />
              nodus-bridge.mjs herunterladen
            </Button>
            <Button variant="outline" size="sm" onClick={() => void testBridge()}>
              PC-Brücke testen
            </Button>
          </div>
          <CopyCommand command="node nodus-bridge.mjs" />
          {bridgeMsg && <p className="font-mono text-xs text-muted-foreground">{bridgeMsg}</p>}
        </div>
      </div>
    </div>
  );
}
