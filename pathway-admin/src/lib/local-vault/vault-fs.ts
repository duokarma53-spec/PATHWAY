import type {
  FileSystemDirectoryHandleWithPerms,
  StorageEstimateInfo,
  StudentFolderSummary,
  VaultBackend,
  VaultManifestFile,
  VaultStats,
} from "./vault-types";

const MANIFEST_FILENAME = ".pathway-vault.json";

export function isIOSBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isTouchMac = ua.includes("macintosh") && "ontouchend" in document;
  return (/iphone|ipad|ipod/.test(ua) || isTouchMac) && !(window as unknown as { MSStream?: unknown }).MSStream;
}

export function getDefaultVaultDeviceLabel(backend: VaultBackend): string {
  if (typeof window === "undefined") return "Office Computer";
  if (backend === "fs_access") return "Office Computer Documents";
  const ua = window.navigator.userAgent.toLowerCase();
  if (/ipad/.test(ua)) return "iPad Storage";
  if (isIOSBrowser()) return "iPhone Storage";
  if (/android/.test(ua)) return "Android Phone Storage";
  return "Browser Local Storage";
}

export function isFsAccessSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "showDirectoryPicker" in window;
}

export function isOpfsSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    typeof navigator !== "undefined" &&
      navigator.storage &&
      typeof navigator.storage.getDirectory === "function"
  );
}

export function detectVaultBackend(): VaultBackend {
  if (isFsAccessSupported()) return "fs_access";
  if (isOpfsSupported()) return "opfs";
  return "unsupported";
}

export function isLocalVaultSupported(): boolean {
  return detectVaultBackend() !== "unsupported";
}

export async function getOpfsRootDirectory(): Promise<FileSystemDirectoryHandleWithPerms> {
  if (!isOpfsSupported()) {
    throw new Error("On-device storage is not supported in this browser.");
  }
  const root = (await navigator.storage.getDirectory()) as FileSystemDirectoryHandleWithPerms;
  return root;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage) return false;
    if (navigator.storage.persisted) {
      const already = await navigator.storage.persisted();
      if (already) return true;
    }
    if (navigator.storage.persist) {
      return await navigator.storage.persist();
    }
    return false;
  } catch {
    return false;
  }
}

export async function getStorageEstimateInfo(): Promise<StorageEstimateInfo | null> {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) return null;
    const est = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted
      ? await navigator.storage.persisted().catch(() => false)
      : false;
    return {
      usageBytes: Number(est.usage || 0),
      quotaBytes: Number(est.quota || 0),
      persisted,
    };
  } catch {
    return null;
  }
}

async function iterateDirectoryEntries(
  dir: FileSystemDirectoryHandleWithPerms
): Promise<Array<[string, FileSystemHandle]>> {
  const results: Array<[string, FileSystemHandle]> = [];
  if (typeof dir.entries === "function") {
    for await (const pair of dir.entries()) {
      results.push(pair);
    }
    return results;
  }
  if (typeof dir.values === "function") {
    for await (const handle of dir.values()) {
      results.push([handle.name, handle]);
    }
  }
  return results;
}

export async function hasExistingOpfsManifest(): Promise<boolean> {
  try {
    if (!isOpfsSupported()) return false;
    const root = await getOpfsRootDirectory();
    await root.getFileHandle(MANIFEST_FILENAME, { create: false });
    return true;
  } catch {
    return false;
  }
}

export async function shareOrSaveFile(
  file: File,
  fileName: string
): Promise<"shared" | "downloaded" | "cancelled"> {
  try {
    const namedFile =
      file.name === fileName ? file : new File([file], fileName, { type: file.type });

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [namedFile] })
    ) {
      await navigator.share({
        title: fileName,
        files: [namedFile],
      });
      return "shared";
    }
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "AbortError") {
      return "cancelled";
    }
    // Fall through to standard download
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return "downloaded";
}

export async function pickVaultDirectory(): Promise<FileSystemDirectoryHandleWithPerms> {
  if (!isLocalVaultSupported()) {
    throw new Error("Local Vault requires Chrome, Edge, or Brave on a desktop/laptop.");
  }
  const picker = (window as unknown as {
    showDirectoryPicker: (opts?: {
      id?: string;
      mode?: "read" | "readwrite";
      startIn?: string;
    }) => Promise<FileSystemDirectoryHandleWithPerms>;
  }).showDirectoryPicker;

  return picker({
    id: "pathway-vault",
    mode: "readwrite",
    startIn: "documents",
  });
}

export async function checkVaultPermission(
  handle: FileSystemDirectoryHandleWithPerms,
  requestIfPrompt: boolean
): Promise<boolean> {
  if (!handle.queryPermission) return true;
  const current = await handle.queryPermission({ mode: "readwrite" });
  if (current === "granted") return true;
  if (!requestIfPrompt || !handle.requestPermission) return false;
  const requested = await handle.requestPermission({ mode: "readwrite" });
  return requested === "granted";
}

export async function readOrInitVaultManifest(
  handle: FileSystemDirectoryHandleWithPerms,
  preferredLabel: string,
  backend?: VaultBackend
): Promise<VaultManifestFile> {
  try {
    const existingHandle = await handle.getFileHandle(MANIFEST_FILENAME, { create: false });
    const file = await existingHandle.getFile();
    const parsed = JSON.parse(await file.text()) as VaultManifestFile;
    if (parsed && parsed.vaultId) {
      return {
        ...parsed,
        backend: parsed.backend || backend,
      };
    }
  } catch {
    // Manifest does not exist yet; create it below.
  }

  const manifest: VaultManifestFile = {
    vaultId: crypto.randomUUID(),
    label: preferredLabel.trim() || handle.name || "Office Laptop Vault",
    version: 1,
    createdAt: new Date().toISOString(),
    backend: backend || detectVaultBackend(),
  };

  const fileHandle = await handle.getFileHandle(MANIFEST_FILENAME, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(JSON.stringify(manifest, null, 2));
  await writable.close();
  return manifest;
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const bytes = Array.from(new Uint8Array(digest));
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function sanitizeFolderName(name: string): string {
  const cleaned = (name || "")
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim();
  return cleaned || "Unnamed Student";
}

export function sanitizeReadableFileName(name: string): string {
  const cleaned = (name || "")
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim();
  return cleaned || "document";
}

export const STUDENT_DOCUMENTS_ROOT_FOLDER = "Students";

export function buildStudentCode(studentId: string): string {
  const clean = (studentId || "").replace(/-/g, "").slice(0, 4).toUpperCase();
  return clean ? `STU-${clean}` : "STU-0000";
}

export function buildStudentFolderName(_studentId: string, studentName: string): string {
  return sanitizeFolderName(studentName);
}

export async function ensureStudentsRootDirectory(
  root: FileSystemDirectoryHandleWithPerms
): Promise<FileSystemDirectoryHandleWithPerms> {
  return resolveDirectoryPath(root, [STUDENT_DOCUMENTS_ROOT_FOLDER], true);
}

export async function checkStudentFolderExists(
  root: FileSystemDirectoryHandleWithPerms,
  studentId: string,
  studentName: string
): Promise<string | null> {
  const cleanName = sanitizeFolderName(studentName);
  const codePrefix = `${buildStudentCode(studentId)}_`;
  try {
    const docsRoot = await resolveDirectoryPath(root, [STUDENT_DOCUMENTS_ROOT_FOLDER], false);
    // 1. Prefer clean full-name folder (e.g. Students/Hatim Suttar)
    try {
      await docsRoot.getDirectoryHandle(cleanName, { create: false });
      return `${STUDENT_DOCUMENTS_ROOT_FOLDER}/${cleanName}`;
    } catch {
      // Check legacy STU-XXXX_Name folder for backwards compatibility
    }
    if (studentId) {
      const entries = await iterateDirectoryEntries(docsRoot);
      for (const [name, entry] of entries) {
        if (entry.kind === "directory" && name.startsWith(codePrefix)) {
          return `${STUDENT_DOCUMENTS_ROOT_FOLDER}/${name}`;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function ensureStudentFolder(
  root: FileSystemDirectoryHandleWithPerms,
  studentName: string,
  studentId?: string
): Promise<{ folderName: string; relativeFolderPath: string }> {
  const docsRoot = await ensureStudentsRootDirectory(root);
  const cleanName = sanitizeFolderName(studentName);

  // 1. Reuse existing clean full-name folder if present
  try {
    await docsRoot.getDirectoryHandle(cleanName, { create: false });
    return {
      folderName: cleanName,
      relativeFolderPath: `${STUDENT_DOCUMENTS_ROOT_FOLDER}/${cleanName}`,
    };
  } catch {
    // Continue to check legacy folder or create new clean full-name folder
  }

  // 2. Reuse legacy STU-XXXX_Name folder if already on disk (no broken links)
  if (studentId) {
    const codePrefix = `${buildStudentCode(studentId)}_`;
    const entries = await iterateDirectoryEntries(docsRoot);
    for (const [name, entry] of entries) {
      if (entry.kind === "directory" && name.startsWith(codePrefix)) {
        return {
          folderName: name,
          relativeFolderPath: `${STUDENT_DOCUMENTS_ROOT_FOLDER}/${name}`,
        };
      }
    }
  }

  // 3. Create new folder using clean student full name
  await docsRoot.getDirectoryHandle(cleanName, { create: true });

  return {
    folderName: cleanName,
    relativeFolderPath: `${STUDENT_DOCUMENTS_ROOT_FOLDER}/${cleanName}`,
  };
}

export async function resolveUniqueStudentFilePath(
  root: FileSystemDirectoryHandleWithPerms,
  studentName: string,
  fileName: string,
  studentId?: string
): Promise<string> {
  const { relativeFolderPath } = await ensureStudentFolder(root, studentName, studentId);
  const dirSegments = relativeFolderPath.split("/").filter(Boolean);
  const targetDir = await resolveDirectoryPath(root, dirSegments, true);

  const safeName = sanitizeReadableFileName(fileName);
  const dotIdx = safeName.lastIndexOf(".");
  const stem = dotIdx > 0 ? safeName.slice(0, dotIdx) : safeName;
  const ext = dotIdx > 0 ? safeName.slice(dotIdx) : "";

  let candidate = safeName;
  let counter = 2;
  while (counter < 100) {
    try {
      await targetDir.getFileHandle(candidate, { create: false });
      candidate = `${stem} (${counter})${ext}`;
      counter += 1;
    } catch {
      // Does not exist yet — safe to use
      break;
    }
  }

  return `${relativeFolderPath}/${candidate}`;
}

export function buildVaultRelativePath(
  studentId: string,
  category: string,
  docId: string,
  fileName: string
): string {
  const safeStudent = sanitizeFileName(studentId || "general");
  const safeCategory = sanitizeFileName(category || "other");
  const safeName = sanitizeFileName(fileName || "document");
  return `students/${safeStudent}/${safeCategory}/${docId}_${safeName}`;
}

async function resolveDirectoryPath(
  root: FileSystemDirectoryHandleWithPerms,
  segments: string[],
  create: boolean
): Promise<FileSystemDirectoryHandleWithPerms> {
  let dir = root;
  for (const segment of segments) {
    dir = (await dir.getDirectoryHandle(segment, { create })) as FileSystemDirectoryHandleWithPerms;
  }
  return dir;
}

export async function writeFileToVault(
  root: FileSystemDirectoryHandleWithPerms,
  relativePath: string,
  file: File
): Promise<void> {
  const parts = relativePath.split("/").filter(Boolean);
  if (parts.length === 0) throw new Error("Invalid relative vault path");
  const fileName = parts[parts.length - 1];
  const dirSegments = parts.slice(0, -1);

  const targetDir = await resolveDirectoryPath(root, dirSegments, true);
  const fileHandle = await targetDir.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  try {
    await writable.write(file);
    await writable.close();
  } catch (err) {
    await writable.abort().catch(() => {});
    throw err;
  }
}

export async function readFileFromVault(
  root: FileSystemDirectoryHandleWithPerms,
  relativePath: string
): Promise<File | null> {
  try {
    const parts = relativePath.split("/").filter(Boolean);
    if (parts.length === 0) return null;
    const fileName = parts[parts.length - 1];
    const dirSegments = parts.slice(0, -1);
    const targetDir = await resolveDirectoryPath(root, dirSegments, false);
    const fileHandle = await targetDir.getFileHandle(fileName, { create: false });
    return await fileHandle.getFile();
  } catch {
    return null;
  }
}

export async function renameFileInVault(
  root: FileSystemDirectoryHandleWithPerms,
  relativePath: string,
  newFileName: string
): Promise<{ newRelativePath: string; finalFileName: string }> {
  const existing = await readFileFromVault(root, relativePath);
  if (!existing) {
    throw new Error("The original file could not be found in the local folder.");
  }

  const parts = relativePath.split("/").filter(Boolean);
  const oldFileName = parts[parts.length - 1];
  const dirSegments = parts.slice(0, -1);
  const parentDir = await resolveDirectoryPath(root, dirSegments, false);

  const sanitized = sanitizeReadableFileName(newFileName);
  const oldDot = oldFileName.lastIndexOf(".");
  const oldExt = oldDot > 0 ? oldFileName.slice(oldDot) : "";
  const hasExt = sanitized.lastIndexOf(".") > 0;
  const targetBase = hasExt ? sanitized : `${sanitized}${oldExt}`;

  const dotIdx = targetBase.lastIndexOf(".");
  const stem = dotIdx > 0 ? targetBase.slice(0, dotIdx) : targetBase;
  const ext = dotIdx > 0 ? targetBase.slice(dotIdx) : "";

  let candidate = targetBase;
  if (candidate.toLowerCase() !== oldFileName.toLowerCase()) {
    let counter = 2;
    while (counter < 100) {
      try {
        await parentDir.getFileHandle(candidate, { create: false });
        candidate = `${stem} (${counter})${ext}`;
        counter += 1;
      } catch {
        break;
      }
    }
  }

  const newHandle = await parentDir.getFileHandle(candidate, { create: true });
  const writable = await newHandle.createWritable();
  try {
    await writable.write(existing);
    await writable.close();
  } catch (err) {
    await writable.abort().catch(() => {});
    throw err;
  }

  if (candidate !== oldFileName) {
    await parentDir.removeEntry(oldFileName);
  }

  return {
    newRelativePath: `${dirSegments.join("/")}/${candidate}`,
    finalFileName: candidate,
  };
}

export async function fileExistsInVault(
  root: FileSystemDirectoryHandleWithPerms,
  relativePath: string
): Promise<boolean> {
  try {
    const parts = relativePath.split("/").filter(Boolean);
    if (parts.length === 0) return false;
    const fileName = parts[parts.length - 1];
    const dirSegments = parts.slice(0, -1);
    const targetDir = await resolveDirectoryPath(root, dirSegments, false);
    await targetDir.getFileHandle(fileName, { create: false });
    return true;
  } catch {
    return false;
  }
}

export async function moveFileToTrash(
  root: FileSystemDirectoryHandleWithPerms,
  relativePath: string
): Promise<boolean> {
  try {
    const existing = await readFileFromVault(root, relativePath);
    const parts = relativePath.split("/").filter(Boolean);
    const fileName = parts[parts.length - 1];
    const dirSegments = parts.slice(0, -1);

    if (existing) {
      const trashDir = await resolveDirectoryPath(root, ["_trash"], true);
      const trashFile = await trashDir.getFileHandle(`${Date.now()}_${fileName}`, {
        create: true,
      });
      const writable = await trashFile.createWritable();
      await writable.write(existing);
      await writable.close();
    }

    const parentDir = await resolveDirectoryPath(root, dirSegments, false);
    await parentDir.removeEntry(fileName);
    return true;
  } catch {
    return false;
  }
}

export async function listStudentFoldersInVault(
  root: FileSystemDirectoryHandleWithPerms
): Promise<StudentFolderSummary[]> {
  try {
    const docsRoot = await resolveDirectoryPath(root, [STUDENT_DOCUMENTS_ROOT_FOLDER], false);
    const entries = await iterateDirectoryEntries(docsRoot);
    const summaries: StudentFolderSummary[] = [];

    for (const [name, entry] of entries) {
      if (entry.kind !== "directory") continue;
      let fileCount = 0;
      let totalBytes = 0;
      try {
        const subEntries = await iterateDirectoryEntries(
          entry as FileSystemDirectoryHandleWithPerms
        );
        for (const [fName, fEntry] of subEntries) {
          if (fName === MANIFEST_FILENAME || fEntry.kind !== "file") continue;
          const file = await (fEntry as FileSystemFileHandle).getFile();
          fileCount += 1;
          totalBytes += file.size;
        }
      } catch {
        // Skip unreadable subfolder
      }
      summaries.push({
        folderName: name,
        relativeFolderPath: `${STUDENT_DOCUMENTS_ROOT_FOLDER}/${name}`,
        fileCount,
        totalBytes,
      });
    }

    return summaries.sort((a, b) => a.folderName.localeCompare(b.folderName));
  } catch {
    return [];
  }
}

export async function scanVaultDirectoryStats(
  root: FileSystemDirectoryHandleWithPerms
): Promise<VaultStats> {
  let totalFiles = 0;
  let totalBytes = 0;

  async function walk(dir: FileSystemDirectoryHandleWithPerms, skipTrash: boolean): Promise<void> {
    const entries = await iterateDirectoryEntries(dir);
    for (const [name, entry] of entries) {
      if (name === MANIFEST_FILENAME) continue;
      if (skipTrash && name === "_trash") continue;
      if (entry.kind === "file") {
        const file = await (entry as FileSystemFileHandle).getFile();
        totalFiles += 1;
        totalBytes += file.size;
      } else if (entry.kind === "directory") {
        await walk(entry as FileSystemDirectoryHandleWithPerms, false);
      }
    }
  }

  await walk(root, true);

  return {
    totalFiles,
    totalBytes,
    lastScannedAt: new Date().toISOString(),
  };
}
