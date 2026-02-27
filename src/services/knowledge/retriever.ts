import { scoreKeyword } from './embeddings';
import { allChunks } from './vectorStore';
export async function retrieveTopK(query: string, k = 4) {
  const chunks = await allChunks();
  return chunks
    .map((c) => ({ ...c, score: scoreKeyword(query, c.text) }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
