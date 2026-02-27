import { DocChunk, KnowledgeDoc } from './types';
const DB = 'nexus-kb'; const STORE_DOCS = 'docs'; const STORE_CHUNKS = 'chunks';
async function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DOCS)) db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORE_CHUNKS)) db.createObjectStore(STORE_CHUNKS, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
}
export async function saveDoc(doc: KnowledgeDoc, chunks: DocChunk[]) {
  const db = await openDb();
  const tx = db.transaction([STORE_DOCS, STORE_CHUNKS], 'readwrite');
  tx.objectStore(STORE_DOCS).put(doc); chunks.forEach((c) => tx.objectStore(STORE_CHUNKS).put(c));
  await new Promise((r, j) => { tx.oncomplete = () => r(null); tx.onerror = () => j(tx.error); });
}
export async function listDocs(): Promise<KnowledgeDoc[]> {
  const db = await openDb(); const tx = db.transaction(STORE_DOCS, 'readonly');
  const req = tx.objectStore(STORE_DOCS).getAll();
  return new Promise((r, j) => { req.onsuccess = () => r(req.result as KnowledgeDoc[]); req.onerror = () => j(req.error); });
}
export async function allChunks(): Promise<DocChunk[]> {
  const db = await openDb(); const tx = db.transaction(STORE_CHUNKS, 'readonly');
  const req = tx.objectStore(STORE_CHUNKS).getAll();
  return new Promise((r, j) => { req.onsuccess = () => r(req.result as DocChunk[]); req.onerror = () => j(req.error); });
}
