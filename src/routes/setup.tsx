import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CheckCircle2Icon,
  CopyIcon,
  DownloadIcon,
  PlugZapIcon,
  TerminalIcon,
  XCircleIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { createId } from "@/lib/db";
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
  const [settings, setSettings] = useState<AgentSettings>(DEFAULT_SETTINGS);
  const [testing, setTesting] = useState(false);
  const [connected, setConnected] = useState<boolean | null>(null);
  const [models, setModels] = useState<OllamaModelInfo[]>([]);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [bridgeMsg, setBridgeMsg] = useState<string | null>(null);

  useEffect(() => {
    setSettings(loadSettings());
  }, []);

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
            Verbinde Nodus mit Ollama auf deinem PC (oder deinem eigenen Cloud-GPU-Server) – 0
            Lovable-Credits pro Nachricht.
          </p>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Badge className="font-mono">1</Badge>
            <h2 className="font-medium text-base">Ollama installieren & Modell laden</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Lade Ollama unter <code className="text-foreground">ollama.com</code> herunter. Für eine
            RTX 3060 (12 GB VRAM) + 16 GB RAM empfehlen wir ein starkes 7B–14B-Coding-Modell mit
            Tool-Calling:
          </p>
          <div className="space-y-2">
            <CopyCommand command="ollama pull qwen2.5-coder:7b" />
            <CopyCommand command="ollama pull qwen2.5-coder:14b" />
          </div>
          <p className="text-xs text-muted-foreground">
            Optional für Bedeutungs-Suche in Dokumenten: <code>ollama pull nomic-embed-text</code>.
            Auf einem gemieteten Cloud-Server (z. B. RunPod / Hetzner) kannst du auch
            32B/70B-Modelle laden und die Server-URL unten eintragen.
          </p>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <Badge className="font-mono">2</Badge>
            <h2 className="font-medium text-base">Browser-Zugriff freigeben (OLLAMA_ORIGINS)</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Damit dein Browser direkt mit Ollama sprechen darf, starte Ollama mit freigegebenem
            Ursprung:
          </p>
          <Tabs defaultValue="windows">
            <TabsList>
              <TabsTrigger value="windows">Windows (PowerShell)</TabsTrigger>
              <TabsTrigger value="mac">macOS</TabsTrigger>
              <TabsTrigger value="linux">Linux / Cloud-Server</TabsTrigger>
            </TabsList>
            <TabsContent value="windows" className="mt-2 space-y-2">
              <CopyCommand command='[System.Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS", "*", "User")' />
              <p className="text-xs text-muted-foreground">
                Danach Ollama in der Taskleiste beenden und neu starten.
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
                <Button asChild size="sm">
                  <Link to="/">Direkt zum Chat</Link>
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
