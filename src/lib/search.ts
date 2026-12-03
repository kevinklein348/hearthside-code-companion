const STOP_WORDS = new Set([
  "der",
  "die",
  "das",
  "ein",
  "eine",
  "einer",
  "einem",
  "einen",
  "und",
  "oder",
  "aber",
  "ist",
  "sind",
  "war",
  "ich",
  "du",
  "er",
  "sie",
  "es",
  "wir",
  "ihr",
  "mit",
  "von",
  "zu",
  "zum",
  "zur",
  "in",
  "im",
  "am",
  "an",
  "auf",
  "für",
  "bei",
  "nicht",
  "auch",
  "wie",
  "was",
  "wer",
  "wo",
  "the",
  "and",
  "for",
  "with",
  "that",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_-]+/gu, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

export interface SearchableItem {
  id: string;
  text: string;
  embedding?: number[];
}

export interface RankedMatch<T> {
  item: T;
  score: number;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function searchBM25<T extends SearchableItem>(
  items: T[],
  query: string,
  limit = 5,
  queryEmbedding?: number[],
): RankedMatch<T>[] {
  if (items.length === 0) return [];
  const queryTokens = tokenize(query);
  const docsTokens = items.map((item) => tokenize(item.text));
  const totalLength = docsTokens.reduce((sum, tokens) => sum + tokens.length, 0);
  const avgDocLength = Math.max(1, totalLength / items.length);

  const docFreq = new Map<string, number>();
  for (const tokens of docsTokens) {
    const unique = new Set(tokens);
    for (const token of unique) {
      docFreq.set(token, (docFreq.get(token) ?? 0) + 1);
    }
  }

  const k1 = 1.5;
  const b = 0.75;
  const scored: RankedMatch<T>[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const tokens = docsTokens[i];
    if (!item || !tokens) continue;

    let bm25 = 0;
    if (queryTokens.length > 0 && tokens.length > 0) {
      const tfMap = new Map<string, number>();
      for (const token of tokens) {
        tfMap.set(token, (tfMap.get(token) ?? 0) + 1);
      }

      for (const qToken of queryTokens) {
        let tf = tfMap.get(qToken) ?? 0;
        if (tf === 0) {
          for (const [docToken, count] of tfMap.entries()) {
            if (docToken.startsWith(qToken) || qToken.startsWith(docToken)) {
              tf += count * 0.5;
            }
          }
        }
        if (tf === 0) continue;
        const df = docFreq.get(qToken) ?? 0;
        const idf = Math.log(1 + (items.length - df + 0.5) / (df + 0.5));
        const denom = tf + k1 * (1 - b + (b * tokens.length) / avgDocLength);
        bm25 += idf * ((tf * (k1 + 1)) / denom);
      }
    }

    let semantic = 0;
    if (queryEmbedding && item.embedding && item.embedding.length === queryEmbedding.length) {
      semantic = Math.max(0, cosineSimilarity(queryEmbedding, item.embedding)) * 3;
    }

    const score = bm25 + semantic;
    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, bItem) => bItem.score - a.score);
  return scored.slice(0, limit);
}

export function chunkText(text: string, maxChunkSize = 900, overlap = 140): string[] {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChunkSize) return [cleaned];

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < cleaned.length) {
    let end = Math.min(cleaned.length, cursor + maxChunkSize);
    if (end < cleaned.length) {
      const paraBreak = cleaned.lastIndexOf("\n\n", end);
      const sentenceBreak = cleaned.lastIndexOf(". ", end);
      if (paraBreak > cursor + maxChunkSize * 0.5) {
        end = paraBreak;
      } else if (sentenceBreak > cursor + maxChunkSize * 0.5) {
        end = sentenceBreak + 1;
      }
    }
    const piece = cleaned.slice(cursor, end).trim();
    if (piece) chunks.push(piece);
    if (end >= cleaned.length) break;
    cursor = Math.max(cursor + 1, end - overlap);
  }
  return chunks;
}
