import { DocChunk } from './types';
export function chunkText(docId: string, name: string, text: string): DocChunk[] {
  const parts = text.split(/\n\n+/).flatMap((p) => p.match(/.{1,600}/gs) || []);
  return parts.map((p, i) => ({ id: `${docId}-${i}`, docId, title: `${name}#${i + 1}`, text: p }));
}
