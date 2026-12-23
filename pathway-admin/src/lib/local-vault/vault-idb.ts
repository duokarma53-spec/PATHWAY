import type { FileSystemDirectoryHandleWithPerms, PendingDocumentSync } from "./vault-types";

const DB_NAME = "pathway_local_vault_db";
const DB_VERSION = 1;
const STORE_HANDLES = "handles";
const STORE_PENDING_SYNC = "pending_sync";
const ACTIVE_HANDLE_KEY = "active_vault_handle";

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available in this environment."));
      return;
    }

    const req = window.indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES);
      }
      if (!db.objectStoreNames.contains(STORE_PENDING_SYNC)) {
        db.createObjectStore(STORE_PENDING_SYNC, { keyPath: "id" });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
  });
}

export async function saveVaultHandle(handle: FileSystemDirectoryHandleWithPerms): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_HANDLES, "readwrite");
    tx.objectStore(STORE_HANDLES).put(handle, ACTIVE_HANDLE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed to persist vault handle"));
  });
}

export async function loadVaultHandle(): Promise<FileSystemDirectoryHandleWithPerms | null> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_HANDLES, "readonly");
    const req = tx.objectStore(STORE_HANDLES).get(ACTIVE_HANDLE_KEY);
    req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandleWithPerms) || null);
    req.onerror = () => reject(req.error || new Error("Failed to read vault handle"));
  });
}

export async function clearVaultHandle(): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_HANDLES, "readwrite");
    tx.objectStore(STORE_HANDLES).delete(ACTIVE_HANDLE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed to clear vault handle"));
  });
}

export async function enqueuePendingSync(item: PendingDocumentSync): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING_SYNC, "readwrite");
    tx.objectStore(STORE_PENDING_SYNC).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed to queue offline metadata sync"));
  });
}

export async function listPendingSyncs(): Promise<PendingDocumentSync[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING_SYNC, "readonly");
    const req = tx.objectStore(STORE_PENDING_SYNC).getAll();
    req.onsuccess = () => resolve((req.result as PendingDocumentSync[]) || []);
    req.onerror = () => reject(req.error || new Error("Failed to list offline sync queue"));
  });
}

export async function removePendingSync(id: string): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING_SYNC, "readwrite");
    tx.objectStore(STORE_PENDING_SYNC).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("Failed to remove offline sync item"));
  });
}
