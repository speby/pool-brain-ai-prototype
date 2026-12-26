/** Notes captured but not yet processed. Lives in IndexedDB, so a page refresh can't lose a recording. */
export type QueuedNote = {
  id: string;
  stopId: string;
  input: "voice" | "typed" | "sample";
  capturedOffline: boolean;
  createdAt: number;
  audio?: Blob;
  text?: string;
  transcribeMs?: number;
  error?: string;
};

let opening: Promise<IDBDatabase> | null = null;
const open = () =>
  (opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("talk-dont-type", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("queue", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await open()).transaction("queue", mode);
  const req = fn(tx.objectStore("queue"));
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const queue = {
  all: async () => (await run<QueuedNote[]>("readonly", (s) => s.getAll())).sort((a, b) => a.createdAt - b.createdAt),
  put: (n: QueuedNote) => run("readwrite", (s) => s.put(n)),
  remove: (id: string) => run("readwrite", (s) => s.delete(id)),
  clear: () => run("readwrite", (s) => s.clear()),
};
