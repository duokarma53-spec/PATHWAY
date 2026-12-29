export type VaultStatus = "unsupported" | "unlinked" | "locked" | "unlocked";
export type VaultBackend = "fs_access" | "opfs" | "unsupported";

export interface StorageEstimateInfo {
  usageBytes: number;
  quotaBytes: number;
  persisted: boolean;
}

export interface StudentFolderSummary {
  folderName: string;
  relativeFolderPath: string;
  fileCount: number;
  totalBytes: number;
}

export interface VaultManifestFile {
  vaultId: string;
  label: string;
  version: number;
  createdAt: string;
  backend?: VaultBackend;
}

export interface VaultStats {
  totalFiles: number;
  totalBytes: number;
  lastScannedAt: string;
}

export interface PendingDocumentSync {
  id: string;
  payload: {
    id: string;
    student_id: string;
    document_type: string;
    category: string;
    file_name: string;
    file_url: string | null;
    file_size_kb: number;
    mime_type: string;
    storage_mode: "local_vault" | "requested";
    vault_id: string;
    vault_label: string;
    local_relative_path: string;
    file_hash_sha256: string;
    pending_local_delete: boolean;
    notes: string | null;
    expiry_date: string | null;
    is_verified: boolean;
    status: string;
  };
  createdAt: string;
}

export interface PermissionDescriptor {
  mode?: "read" | "readwrite";
}

export interface FileSystemDirectoryHandleWithPerms extends FileSystemDirectoryHandle {
  queryPermission?: (descriptor?: PermissionDescriptor) => Promise<PermissionState>;
  requestPermission?: (descriptor?: PermissionDescriptor) => Promise<PermissionState>;
  entries?: () => AsyncIterableIterator<[string, FileSystemHandle]>;
  values?: () => AsyncIterableIterator<FileSystemHandle>;
}
