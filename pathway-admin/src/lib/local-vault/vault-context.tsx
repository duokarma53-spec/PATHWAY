"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { getCachedAuthUser } from "@/lib/cache/crm-cache";
import type {
  FileSystemDirectoryHandleWithPerms,
  PendingDocumentSync,
  StorageEstimateInfo,
  StudentFolderSummary,
  VaultBackend,
  VaultManifestFile,
  VaultStats,
  VaultStatus,
} from "./vault-types";
import {
  clearVaultHandle,
  enqueuePendingSync,
  listPendingSyncs,
  loadVaultHandle,
  removePendingSync,
  saveVaultHandle,
} from "./vault-idb";
import {
  buildVaultRelativePath,
  checkStudentFolderExists,
  checkVaultPermission,
  computeFileSha256,
  detectVaultBackend,
  ensureStudentFolder,
  ensureStudentsRootDirectory,
  fileExistsInVault,
  getDefaultVaultDeviceLabel,
  getOpfsRootDirectory,
  getStorageEstimateInfo,
  hasExistingOpfsManifest,
  isLocalVaultSupported,
  listStudentFoldersInVault,
  moveFileToTrash,
  pickVaultDirectory,
  readFileFromVault,
  readOrInitVaultManifest,
  renameFileInVault,
  requestPersistentStorage,
  resolveUniqueStudentFilePath,
  scanVaultDirectoryStats,
  writeFileToVault,
} from "./vault-fs";

interface SaveLocalDocInput {
  docId?: string;
  studentId: string;
  studentName?: string;
  documentType: string;
  category: string;
  file: File;
  expiryDate?: string | null;
  notes?: string | null;
  uploadedBy?: string | null;
}

interface SaveLocalDocResult {
  success: boolean;
  queuedOffline?: boolean;
  docId: string;
  relativePath: string;
  sha256: string;
  error?: string;
}

interface LocalVaultContextValue {
  status: VaultStatus;
  backend: VaultBackend;
  vaultMeta: VaultManifestFile | null;
  stats: VaultStats | null;
  storageEstimate: StorageEstimateInfo | null;
  pendingSyncCount: number;
  linkVault: (preferredLabel?: string) => Promise<VaultManifestFile | null>;
  unlockVault: () => Promise<boolean>;
  disconnectVault: () => Promise<void>;
  refreshStats: () => Promise<VaultStats | null>;
  listStudentFolders: () => Promise<StudentFolderSummary[]>;
  checkStudentFolderInVault: (studentId: string, studentName: string) => Promise<string | null>;
  ensureStudentFolderInVault: (studentName: string, studentId?: string) => Promise<string | null>;
  saveDocumentToVault: (input: SaveLocalDocInput) => Promise<SaveLocalDocResult>;
  readDocumentFromVault: (relativePath: string) => Promise<File | null>;
  checkDocumentExistsInVault: (relativePath: string) => Promise<boolean>;
  renameDocumentInVault: (
    docId: string,
    relativePath: string,
    newFileName: string
  ) => Promise<{ success: boolean; finalFileName?: string; newRelativePath?: string; error?: string }>;
  deleteDocumentFromVault: (
    docId: string,
    relativePath?: string | null,
    metadataOnly?: boolean
  ) => Promise<boolean>;
  reconcileVault: () => Promise<{ trashedCount: number; syncedOfflineCount: number }>;
}

const LocalVaultContext = React.createContext<LocalVaultContextValue | null>(null);

export function LocalVaultProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<VaultStatus>("unlinked");
  const [backend, setBackend] = React.useState<VaultBackend>("unsupported");
  const [handle, setHandle] = React.useState<FileSystemDirectoryHandleWithPerms | null>(null);
  const [vaultMeta, setVaultMeta] = React.useState<VaultManifestFile | null>(null);
  const [stats, setStats] = React.useState<VaultStats | null>(null);
  const [storageEstimate, setStorageEstimate] = React.useState<StorageEstimateInfo | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = React.useState(0);

  const registerVaultDevice = React.useCallback(
    async (manifest: VaultManifestFile, vaultStats?: VaultStats | null) => {
      try {
        const supabase = createClient();
        const user = await getCachedAuthUser();

        await supabase.from("vault_devices").upsert(
          {
            vault_id: manifest.vaultId,
            label: manifest.label,
            owner_id: user?.id ?? null,
            last_connected_at: new Date().toISOString(),
            total_files: vaultStats?.totalFiles ?? 0,
            total_size_kb: vaultStats ? Math.round(vaultStats.totalBytes / 1024) : 0,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "vault_id" }
        );
      } catch {
        // Non-fatal if offline or vault_devices not yet migrated
      }
    },
    []
  );

  const flushOfflineQueue = React.useCallback(async (): Promise<number> => {
    let flushed = 0;
    try {
      const queued = await listPendingSyncs();
      setPendingSyncCount(queued.length);
      if (queued.length === 0) return 0;

      const supabase = createClient();
      for (const item of queued) {
        const { error } = await supabase.from("documents").upsert(item.payload, {
          onConflict: "id",
        });
        if (!error) {
          await removePendingSync(item.id);
          flushed += 1;
        }
      }
      const remaining = await listPendingSyncs();
      setPendingSyncCount(remaining.length);
    } catch {
      // Ignore while offline
    }
    return flushed;
  }, []);

  const refreshStatsWithHandle = React.useCallback(
    async (dirHandle: FileSystemDirectoryHandleWithPerms, manifest?: VaultManifestFile | null) => {
      const nextStats = await scanVaultDirectoryStats(dirHandle);
      setStats(nextStats);
      const est = await getStorageEstimateInfo();
      if (est) setStorageEstimate(est);
      if (manifest) {
        await registerVaultDevice(manifest, nextStats);
      }
      return nextStats;
    },
    [registerVaultDevice]
  );

  const reconcileWithHandle = React.useCallback(
    async (dirHandle: FileSystemDirectoryHandleWithPerms, manifest: VaultManifestFile) => {
      const syncedOfflineCount = await flushOfflineQueue();
      let trashedCount = 0;

      try {
        const supabase = createClient();
        const { data: toDelete } = await supabase
          .from("documents")
          .select("id, local_relative_path")
          .eq("vault_id", manifest.vaultId)
          .eq("pending_local_delete", true);

        if (toDelete && toDelete.length > 0) {
          for (const row of toDelete) {
            if (row.local_relative_path) {
              await moveFileToTrash(dirHandle, row.local_relative_path);
              trashedCount += 1;
            }
            await supabase.from("documents").delete().eq("id", row.id);
          }
        }
      } catch {
        // Non-fatal while offline
      }

      await refreshStatsWithHandle(dirHandle, manifest);
      return { trashedCount, syncedOfflineCount };
    },
    [flushOfflineQueue, refreshStatsWithHandle]
  );

  // Boot: detect desktop File System Access API OR mobile/iOS OPFS private folder vault
  React.useEffect(() => {
    let cancelled = false;

    async function init() {
      const detected = detectVaultBackend();
      if (!cancelled) setBackend(detected);

      if (detected === "unsupported") {
        setStatus("unsupported");
        return;
      }

      try {
        const queued = await listPendingSyncs();
        if (!cancelled) setPendingSyncCount(queued.length);
      } catch {
        // Ignore IDB init error
      }

      // On Android/iOS phones (and browsers without showDirectoryPicker), auto-connect OPFS vault
      if (detected === "opfs") {
        try {
          const exists = await hasExistingOpfsManifest();
          if (cancelled) return;
          if (!exists) {
            const est = await getStorageEstimateInfo();
            if (!cancelled && est) setStorageEstimate(est);
            setStatus("unlinked");
            return;
          }
          const root = await getOpfsRootDirectory();
          const manifest = await readOrInitVaultManifest(
            root,
            getDefaultVaultDeviceLabel("opfs"),
            "opfs"
          );
          if (cancelled) return;
          setHandle(root);
          setVaultMeta(manifest);
          setStatus("unlocked");
          await reconcileWithHandle(root, manifest);
        } catch {
          if (!cancelled) setStatus("unlinked");
        }
        return;
      }

      // Desktop File System Access API flow (unchanged)
      try {
        const saved = await loadVaultHandle();
        if (!saved || cancelled) {
          if (!cancelled) setStatus("unlinked");
          return;
        }

        setHandle(saved);
        const granted = await checkVaultPermission(saved, false);
        if (!granted) {
          if (!cancelled) setStatus("locked");
          return;
        }

        const manifest = await readOrInitVaultManifest(
          saved,
          saved.name || getDefaultVaultDeviceLabel("fs_access"),
          "fs_access"
        );
        if (cancelled) return;
        setVaultMeta(manifest);
        setStatus("unlocked");
        await reconcileWithHandle(saved, manifest);
      } catch {
        if (!cancelled) setStatus("unlinked");
      }
    }

    init();
    const handleOnline = () => {
      flushOfflineQueue();
    };
    window.addEventListener("online", handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
    };
  }, [flushOfflineQueue, reconcileWithHandle]);

  const linkVault = React.useCallback(
    async (preferredLabel?: string): Promise<VaultManifestFile | null> => {
      const detected = detectVaultBackend();
      setBackend(detected);

      if (detected === "unsupported") {
        setStatus("unsupported");
        return null;
      }

      if (detected === "opfs") {
        await requestPersistentStorage();
        const root = await getOpfsRootDirectory();
        const manifest = await readOrInitVaultManifest(
          root,
          preferredLabel || getDefaultVaultDeviceLabel("opfs"),
          "opfs"
        );
        await ensureStudentsRootDirectory(root);
        setHandle(root);
        setVaultMeta(manifest);
        setStatus("unlocked");
        await reconcileWithHandle(root, manifest);
        return manifest;
      }

      const picked = await pickVaultDirectory();
      const granted = await checkVaultPermission(picked, true);
      if (!granted) {
        setStatus("locked");
        return null;
      }

      const manifest = await readOrInitVaultManifest(
        picked,
        preferredLabel || picked.name || getDefaultVaultDeviceLabel("fs_access"),
        "fs_access"
      );
      await ensureStudentsRootDirectory(picked);
      await saveVaultHandle(picked);
      setHandle(picked);
      setVaultMeta(manifest);
      setStatus("unlocked");
      await reconcileWithHandle(picked, manifest);
      return manifest;
    },
    [reconcileWithHandle]
  );

  const unlockVault = React.useCallback(async (): Promise<boolean> => {
    const detected = detectVaultBackend();
    if (detected === "opfs") {
      try {
        await requestPersistentStorage();
        const root = await getOpfsRootDirectory();
        const manifest = await readOrInitVaultManifest(
          root,
          getDefaultVaultDeviceLabel("opfs"),
          "opfs"
        );
        setHandle(root);
        setVaultMeta(manifest);
        setStatus("unlocked");
        await reconcileWithHandle(root, manifest);
        return true;
      } catch {
        setStatus("unlinked");
        return false;
      }
    }

    if (!handle) return false;
    const granted = await checkVaultPermission(handle, true);
    if (!granted) {
      setStatus("locked");
      return false;
    }

    const manifest = await readOrInitVaultManifest(
      handle,
      handle.name || getDefaultVaultDeviceLabel("fs_access"),
      "fs_access"
    );
    setVaultMeta(manifest);
    setStatus("unlocked");
    await reconcileWithHandle(handle, manifest);
    return true;
  }, [handle, reconcileWithHandle]);

  const disconnectVault = React.useCallback(async (): Promise<void> => {
    if (backend === "fs_access") {
      await clearVaultHandle();
    }
    setHandle(null);
    setVaultMeta(null);
    setStats(null);
    setStatus(isLocalVaultSupported() ? "unlinked" : "unsupported");
  }, [backend]);

  const refreshStats = React.useCallback(async (): Promise<VaultStats | null> => {
    if (!handle || status !== "unlocked") return null;
    return refreshStatsWithHandle(handle, vaultMeta);
  }, [handle, status, vaultMeta, refreshStatsWithHandle]);

  const listStudentFolders = React.useCallback(async (): Promise<StudentFolderSummary[]> => {
    if (!handle || status !== "unlocked") return [];
    return listStudentFoldersInVault(handle);
  }, [handle, status]);

  const checkStudentFolderInVault = React.useCallback(
    async (studentId: string, studentName: string): Promise<string | null> => {
      if (!handle || status !== "unlocked") return null;
      return checkStudentFolderExists(handle, studentId, studentName);
    },
    [handle, status]
  );

  const ensureStudentFolderInVault = React.useCallback(
    async (studentName: string, studentId?: string): Promise<string | null> => {
      if (!handle || status !== "unlocked" || !studentName.trim()) return null;
      try {
        const res = await ensureStudentFolder(handle, studentName, studentId);
        return res.relativeFolderPath;
      } catch {
        return null;
      }
    },
    [handle, status]
  );

  const saveDocumentToVault = React.useCallback(
    async (input: SaveLocalDocInput): Promise<SaveLocalDocResult> => {
      if (!handle || !vaultMeta || status !== "unlocked") {
        return {
          success: false,
          docId: input.docId || "",
          relativePath: "",
          sha256: "",
          error: "Documents folder is locked. Click Unlock Folder to save files.",
        };
      }

      const docId = input.docId || crypto.randomUUID();
      const relativePath = input.studentName?.trim()
        ? await resolveUniqueStudentFilePath(
            handle,
            input.studentName,
            input.file.name,
            input.studentId
          )
        : buildVaultRelativePath(
            input.studentId,
            input.category,
            docId,
            input.file.name
          );
      const sha256 = await computeFileSha256(input.file);
      const sizeKb = Math.max(1, Math.round(input.file.size / 1024));
      const mimeType = input.file.type || "application/octet-stream";

      // 1. Write file atomically to laptop disk first
      await writeFileToVault(handle, relativePath, input.file);

      const finalFileName = relativePath.split("/").pop() || input.file.name;
      const payload: PendingDocumentSync["payload"] = {
        id: docId,
        student_id: input.studentId,
        document_type: input.documentType,
        category: input.category,
        file_name: finalFileName,
        file_url: null,
        file_size_kb: sizeKb,
        mime_type: mimeType,
        storage_mode: "local_vault",
        vault_id: vaultMeta.vaultId,
        vault_label: vaultMeta.label,
        local_relative_path: relativePath,
        file_hash_sha256: sha256,
        pending_local_delete: false,
        notes: input.notes || null,
        expiry_date: input.expiryDate || null,
        is_verified: false,
        status: "under_review",
      };

      // 2. Sync lightweight metadata row to Supabase (or queue offline if network fails)
      try {
        const supabase = createClient();
        const { error } = await supabase.from("documents").upsert(
          {
            ...payload,
            uploaded_by: input.uploadedBy || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

        if (error) throw error;

        await refreshStatsWithHandle(handle, vaultMeta);
        return { success: true, docId, relativePath, sha256 };
      } catch {
        await enqueuePendingSync({
          id: docId,
          payload,
          createdAt: new Date().toISOString(),
        });
        const queued = await listPendingSyncs();
        setPendingSyncCount(queued.length);
        await refreshStatsWithHandle(handle, vaultMeta);
        return {
          success: true,
          queuedOffline: true,
          docId,
          relativePath,
          sha256,
        };
      }
    },
    [handle, vaultMeta, status, refreshStatsWithHandle]
  );

  const readDocumentFromVault = React.useCallback(
    async (relativePath: string): Promise<File | null> => {
      if (!handle || status !== "unlocked") return null;
      return readFileFromVault(handle, relativePath);
    },
    [handle, status]
  );

  const checkDocumentExistsInVault = React.useCallback(
    async (relativePath: string): Promise<boolean> => {
      if (!handle || status !== "unlocked" || !relativePath) return false;
      return fileExistsInVault(handle, relativePath);
    },
    [handle, status]
  );

  const renameDocumentInVault = React.useCallback(
    async (
      docId: string,
      relativePath: string,
      newFileName: string
    ): Promise<{ success: boolean; finalFileName?: string; newRelativePath?: string; error?: string }> => {
      if (!handle || status !== "unlocked") {
        return { success: false, error: "Local storage is locked. Unlock it first." };
      }
      try {
        const { newRelativePath, finalFileName } = await renameFileInVault(
          handle,
          relativePath,
          newFileName
        );
        const supabase = createClient();
        const { error } = await supabase
          .from("documents")
          .update({
            file_name: finalFileName,
            local_relative_path: newRelativePath,
            updated_at: new Date().toISOString(),
          })
          .eq("id", docId);
        if (error) {
          return { success: false, error: "File renamed locally, but record update failed." };
        }
        return { success: true, finalFileName, newRelativePath };
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : "Could not rename file.",
        };
      }
    },
    [handle, status]
  );

  const deleteDocumentFromVault = React.useCallback(
    async (
      docId: string,
      relativePath?: string | null,
      metadataOnly = false
    ): Promise<boolean> => {
      const supabase = createClient();

      if (metadataOnly) {
        const { error } = await supabase.from("documents").delete().eq("id", docId);
        return !error;
      }

      if (handle && status === "unlocked" && relativePath) {
        await moveFileToTrash(handle, relativePath);
        await supabase.from("documents").delete().eq("id", docId);
        await refreshStatsWithHandle(handle, vaultMeta);
        return true;
      }

      // When folder isn't attached: soft-flag for desktop cleanup
      await supabase
        .from("documents")
        .update({ pending_local_delete: true, updated_at: new Date().toISOString() })
        .eq("id", docId);
      return true;
    },
    [handle, status, vaultMeta, refreshStatsWithHandle]
  );

  const reconcileVault = React.useCallback(async () => {
    if (!handle || !vaultMeta || status !== "unlocked") {
      const syncedOfflineCount = await flushOfflineQueue();
      return { trashedCount: 0, syncedOfflineCount };
    }
    return reconcileWithHandle(handle, vaultMeta);
  }, [handle, vaultMeta, status, flushOfflineQueue, reconcileWithHandle]);

  const value: LocalVaultContextValue = {
    status,
    backend,
    vaultMeta,
    stats,
    storageEstimate,
    pendingSyncCount,
    linkVault,
    unlockVault,
    disconnectVault,
    refreshStats,
    listStudentFolders,
    checkStudentFolderInVault,
    ensureStudentFolderInVault,
    saveDocumentToVault,
    readDocumentFromVault,
    checkDocumentExistsInVault,
    renameDocumentInVault,
    deleteDocumentFromVault,
    reconcileVault,
  };

  return <LocalVaultContext.Provider value={value}>{children}</LocalVaultContext.Provider>;
}

export function useLocalVault(): LocalVaultContextValue {
  const ctx = React.useContext(LocalVaultContext);
  if (!ctx) {
    throw new Error("useLocalVault must be used within a LocalVaultProvider");
  }
  return ctx;
}
