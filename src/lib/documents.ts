import { createId, getDb, notifyDataChanged, type ChunkRecord, type DocumentRecord } from "./db";
import { chunkText } from "./search";
import { loadSettings } from "./settings";

async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  const workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pages: string[] = [];

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const line = textContent.items
      .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (line) {
      pages.push(`[Seite ${pageNumber}]\n${line}`);
    }
  }
  return pages.join("\n\n");
}

export async function fetchOllamaEmbedding(
  ollamaUrl: string,
  model: string,
  prompt: string,
): Promise<number[] | undefined> {
  try {
    const response = await fetch(`${ollamaUrl}/api/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt }),
    });
    if (!response.ok) return undefined;
    const data = (await response.json()) as { embedding?: unknown };
    if (Array.isArray(data.embedding) && data.embedding.every((n) => typeof n === "number")) {
      return data.embedding as number[];
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export async function ingestDocumentFile(
  file: File,
  onProgress?: (label: string) => void,
): Promise<DocumentRecord> {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  onProgress?.(isPdf ? `Lese PDF „${file.name}“…` : `Lese „${file.name}“…`);

  const rawText = isPdf ? await extractPdfText(file) : await file.text();
  const pieces = chunkText(rawText, 900, 140);
  if (pieces.length === 0) {
    throw new Error(`„${file.name}“ enthält keinen lesbaren Text.`);
  }

  const settings = loadSettings();
  const docId = createId("doc");
  const chunks: ChunkRecord[] = [];

  for (let i = 0; i < pieces.length; i += 1) {
    const content = pieces[i];
    if (!content) continue;
    const record: ChunkRecord = {
      id: createId("chk"),
      documentId: docId,
      documentName: file.name,
      index: i,
      content,
    };
    if (settings.provider === "ollama" && settings.useEmbeddings) {
      onProgress?.(`Erstelle Embeddings (${i + 1}/${pieces.length})…`);
      const embedding = await fetchOllamaEmbedding(
        settings.ollamaUrl,
        settings.embeddingModel,
        content,
      );
      if (embedding) record.embedding = embedding;
    }
    chunks.push(record);
  }

  const docRecord: DocumentRecord = {
    id: docId,
    name: file.name,
    mimeType: file.type || (isPdf ? "application/pdf" : "text/plain"),
    size: file.size,
    chunkCount: chunks.length,
    createdAt: Date.now(),
  };

  const db = getDb();
  await db.transaction("rw", db.documents, db.chunks, async () => {
    await db.documents.put(docRecord);
    await db.chunks.bulkPut(chunks);
  });
  notifyDataChanged();
  return docRecord;
}

export async function deleteDocument(documentId: string): Promise<void> {
  const db = getDb();
  await db.transaction("rw", db.documents, db.chunks, async () => {
    await db.chunks.where("documentId").equals(documentId).delete();
    await db.documents.delete(documentId);
  });
  notifyDataChanged();
}
