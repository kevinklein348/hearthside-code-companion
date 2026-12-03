import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { NodusLogo } from "@/components/NodusLogo";
import { ensureInitialThread, notifyDataChanged } from "@/lib/db";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Nodus – Dein persönlicher lokaler KI-Agent" },
      {
        name: "description",
        content:
          "Starte deinen lokalen, lernfähigen KI-Agenten mit Ollama, lokalem Gedächtnis, Dokumentensuche und Code-Sandbox.",
      },
      { property: "og:title", content: "Nodus – Dein persönlicher lokaler KI-Agent" },
      {
        property: "og:description",
        content:
          "Starte deinen lokalen, lernfähigen KI-Agenten mit Ollama, lokalem Gedächtnis, Dokumentensuche und Code-Sandbox.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    void ensureInitialThread().then((thread) => {
      if (!active) return;
      notifyDataChanged();
      void navigate({ to: "/chat/$threadId", params: { threadId: thread.id }, replace: true });
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <NodusLogo className="size-10 animate-pulse" />
      <p className="font-mono text-xs text-muted-foreground">Lokalen Arbeitsbereich öffnen…</p>
    </div>
  );
}
