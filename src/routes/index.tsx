import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  CloudIcon,
  DownloadIcon,
  LockIcon,
  MessageSquareIcon,
  ShieldCheckIcon,
  WrenchIcon,
} from "lucide-react";
import { useState } from "react";

import { NodusLogo } from "@/components/NodusLogo";
import { Button } from "@/components/ui/button";
import { ensureInitialThread, notifyDataChanged } from "@/lib/db";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nodus – 100 % anonymer, lokaler KI-Agent" },
      {
        name: "description",
        content:
          "Dein lokaler, anonymer KI-Agent ohne Cloud-Zwang. Lade Nodus direkt herunter und richte ihn in wenigen Minuten mit Ollama ein.",
      },
      { property: "og:title", content: "Nodus – 100 % anonymer, lokaler KI-Agent" },
      {
        property: "og:description",
        content:
          "Dein lokaler, anonymer KI-Agent ohne Cloud-Zwang. Lade Nodus direkt herunter und richte ihn in wenigen Minuten mit Ollama ein.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const [openingChat, setOpeningChat] = useState(false);

  const handleOpenChat = async () => {
    setOpeningChat(true);
    try {
      const thread = await ensureInitialThread();
      notifyDataChanged();
      await navigate({ to: "/chat/$threadId", params: { threadId: thread.id } });
    } finally {
      setOpeningChat(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-4xl space-y-10">
        <section className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-status-ok/35 bg-status-ok/10 px-3 py-1 font-mono text-xs text-status-ok">
            <ShieldCheckIcon className="size-3.5" />
            <span>100 % ANONYM &amp; LOKAL</span>
          </div>

          <div className="flex items-start gap-4">
            <NodusLogo className="mt-1 hidden size-12 shrink-0 sm:block" />
            <div className="space-y-3">
              <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
                Dein KI-Agent. Vollständig anonym auf deinem eigenen Gerät.
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
                Nodus läuft ohne Konto, ohne Tracking und ohne fremde Server. Alle Chats,
                Erinnerungen, Dokumente und Fähigkeiten bleiben ausschließlich lokal auf deinem
                Gerät –{" "}
                <strong className="text-foreground">
                  alles ist zu 100 % anonym, außer du verbindest bewusst ein externes Cloud-Modell.
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg" className="gap-2">
              <a href="/downloads/nodus-lokal.zip" download="nodus-lokal.zip">
                <DownloadIcon className="size-4" />
                Nodus für PC herunterladen (.zip)
              </a>
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="gap-2"
              disabled={openingChat}
              onClick={() => void handleOpenChat()}
            >
              <MessageSquareIcon className="size-4" />
              {openingChat ? "Öffne Chat…" : "Direkt zum Chat"}
            </Button>
            <Button asChild size="lg" variant="outline" className="gap-2">
              <Link to="/setup">
                <WrenchIcon className="size-4" />
                Einrichtung ansehen
              </Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2" aria-label="Datenschutz und Modi">
          <div className="space-y-3 rounded-lg border border-status-ok/35 bg-card p-5">
            <div className="flex items-center gap-2 text-status-ok">
              <LockIcon className="size-4" />
              <h2 className="font-semibold text-base text-foreground">
                Standard: 100 % Anonym (Lokal mit Ollama)
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Wenn du Nodus lokal auf deinem PC mit Ollama nutzt, verlässt keine einzige Nachricht
              dein Gerät. Es gibt keine Anmeldung, keine Analyse-Tracker, keine Cloud-Datenbank und
              keine laufenden Kosten.
            </p>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li>• Chats, Gedächtnis &amp; Dokumente liegen nur in deinem Browser-Speicher</li>
              <li>• KI-Berechnung läuft direkt auf deiner eigenen Grafikkarte/CPU</li>
              <li>• Funktioniert sogar komplett ohne Internetverbindung</li>
            </ul>
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-primary">
              <CloudIcon className="size-4" />
              <h2 className="font-semibold text-base text-foreground">
                Ausnahme: Eigene Cloud-Modelle (optional)
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Nur wenn du selbst in den Einstellungen einen externen Anbieter (z. B. Groq,
              OpenRouter, OpenAI oder deinen gemieteten GPU-Server) hinterlegst, werden deine
              Chat-Eingaben an diesen Anbieter gesendet.
            </p>
            <ul className="space-y-1.5 text-xs text-muted-foreground">
              <li>• Standardmäßig deaktiviert – du entscheidest selbst</li>
              <li>• Dein API-Schlüssel bleibt ausschließlich lokal auf deinem Gerät</li>
              <li>• Unten links siehst du jederzeit live: „Lokal“ oder „API“</li>
            </ul>
          </div>
        </section>

        <section className="space-y-4 border-t border-border pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">
                So startest du Nodus in 3 Schritten auf deinem PC
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Lokal gestartet verbindet sich Nodus direkt mit Ollama – ganz ohne Browser-Sperren
                oder Tunnel.
              </p>
            </div>
            <Button asChild variant="ghost" size="sm" className="gap-1.5 text-primary">
              <Link to="/setup">
                Vollständige Anleitung
                <ArrowRightIcon className="size-4" />
              </Link>
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 rounded-lg border border-border bg-card p-4">
              <span className="font-mono text-xs text-primary">SCHRITT 01</span>
              <h3 className="font-medium text-sm">Herunterladen &amp; entpacken</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Lade oben <code>nodus-lokal.zip</code> herunter und entpacke den Ordner z. B. auf
                deinem Desktop.
              </p>
            </div>
            <div className="space-y-1.5 rounded-lg border border-border bg-card p-4">
              <span className="font-mono text-xs text-primary">SCHRITT 02</span>
              <h3 className="font-medium text-sm">Start-Datei ausführen</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Starte <code>START_WINDOWS.bat</code> (oder <code>START_MAC_LINUX.command</code>).
                Nodus öffnet sich auf <code>http://localhost:8080</code>.
              </p>
            </div>
            <div className="space-y-1.5 rounded-lg border border-border bg-card p-4">
              <span className="font-mono text-xs text-primary">SCHRITT 03</span>
              <h3 className="font-medium text-sm">Ollama verbinden &amp; loslegen</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Prüfe unter „Einrichtung“ dein lokales Ollama-Modell und nutze Nodus komplett anonym
                und unbegrenzt.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
