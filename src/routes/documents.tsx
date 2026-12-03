import { createFileRoute } from "@tanstack/react-router";
import { FileTextIcon, SearchIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDb, type DocumentRecord } from "@/lib/db";
import { deleteDocument, ingestDocumentFile } from "@/lib/documents";
import { searchBM25 } from "@/lib/search";

export const Route = createFileRoute("/documents")({
  head: () => ({
    meta: [
      { title: "Dokumente – Nodus" },
      {
        name: "description",
        content:
          "Lade PDF-, Text- und Markdown-Dateien lokal in deinen Browser und durchsuche sie mit Nodus.",
      },
      { property: "og:title", content: "Dokumente – Nodus" },
      {
        property: "og:description",
        content:
          "Lade PDF-, Text- und Markdown-Dateien lokal in deinen Browser und durchsuche sie mit Nodus.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DocumentsPage,
});

interface SearchHit {
  id: string;
  documentName: string;
  index: number;
  content: string;
  score: number;
}

function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const reload = useCallback(async () => {
    if (typeof window === "undefined") return;
    const list = await getDb().documents.orderBy("createdAt").reverse().toArray();
    setDocuments(list);
  }, []);

  useEffect(() => {
    void reload();
    const onData = () => void reload();
    window.addEventListener("nodus:data-changed", onData);
    return () => window.removeEventListener("nodus:data-changed", onData);
  }, [reload]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    for (const file of Array.from(fileList)) {
      try {
        await ingestDocumentFile(file, setProgress);
        toast.success(`„${file.name}“ lokal indiziert.`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Datei konnte nicht gelesen werden.");
      }
    }
    setProgress(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleSearch = async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setHits([]);
      return;
    }
    const chunks = await getDb().chunks.toArray();
    const ranked = searchBM25(
      chunks.map((c) => ({ id: c.id, text: c.content, chunk: c })),
      trimmed,
      6,
    );
    setHits(
      ranked.map((r) => ({
        id: r.item.id,
        documentName: r.item.chunk.documentName,
        index: r.item.chunk.index + 1,
        content: r.item.chunk.content,
        score: Number(r.score.toFixed(2)),
      })),
    );
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Lokale Dokumente</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              PDF, Markdown, Text oder Code-Dateien werden nur im Browser gelesen und in Abschnitte
              geteilt.
            </p>
          </div>
          <div>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".pdf,.txt,.md,.markdown,.json,.lua,.js,.ts,.csv"
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <Button
              onClick={() => inputRef.current?.click()}
              disabled={Boolean(progress)}
              className="gap-2"
            >
              <UploadIcon className="size-4" />
              Dateien laden
            </Button>
          </div>
        </div>

        {progress && (
          <div className="rounded-lg border border-primary/40 bg-card px-4 py-3 font-mono text-xs text-primary">
            {progress}
          </div>
        )}

        <div className="space-y-2">
          {documents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Noch keine Dokumente vorhanden. Lade eine PDF-, Text- oder Markdown-Datei hoch, damit
              Nodus darin suchen kann.
            </div>
          ) : (
            documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <FileTextIcon className="size-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <div className="truncate font-medium text-sm">{doc.name}</div>
                    <div className="font-mono text-xs text-muted-foreground">
                      {doc.chunkCount} Abschnitte · {Math.max(1, Math.round(doc.size / 1024))} KB
                    </div>
                  </div>
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`${doc.name} löschen`}
                  onClick={() => void deleteDocument(doc.id)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2Icon className="size-4" />
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 border-t border-border pt-6">
          <h2 className="font-medium text-base">Dokumentensuche testen</h2>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Begriff in deinen Dokumenten suchen…"
                className="pl-9"
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleSearch();
                }}
              />
            </div>
            <Button variant="secondary" onClick={() => void handleSearch()}>
              Suchen
            </Button>
          </div>
          {hits.length > 0 && (
            <div className="space-y-2">
              {hits.map((hit) => (
                <div
                  key={hit.id}
                  className="space-y-1.5 rounded-lg border border-border bg-card p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="font-mono text-[11px]">
                      {hit.documentName} · Abschnitt {hit.index}
                    </Badge>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      Relevanz {hit.score}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{hit.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
