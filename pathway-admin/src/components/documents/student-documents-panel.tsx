"use client";

import * as React from "react";
import {
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  Smartphone,
  Trash2,
  Unlock,
  AlertTriangle,
} from "lucide-react";
import type { StudentDocument } from "@/lib/crm-types";
import { useLocalVault } from "@/lib/local-vault/vault-context";
import {
  CATEGORY_UI_TO_DB,
  formatBytesSize,
  logDocumentAudit,
  recalculateStudentDocumentProgress,
} from "@/lib/local-vault/documents-service";
import {
  buildStudentCode,
  getDefaultVaultDeviceLabel,
  shareOrSaveFile,
} from "@/lib/local-vault/vault-fs";
import { DocumentPreviewDialog } from "./document-preview-dialog";
import {
  PwButton,
  PwInput,
  PwModal,
  PwSelect,
  pwToast,
} from "@/components/design-system";

interface StudentDocumentsPanelProps {
  studentId: string;
  studentName: string;
  studentCode?: string;
  actorName: string;
  documents: StudentDocument[];
  onRefresh: () => void;
}

function getFileTypeLabel(doc: { fileName: string; mimeType?: string }): string {
  const mime = (doc.mimeType || "").toLowerCase();
  const ext = doc.fileName.includes(".")
    ? doc.fileName.split(".").pop()?.toUpperCase() || ""
    : "";
  if (mime === "application/pdf" || ext === "PDF") return "PDF";
  if (mime.startsWith("image/") || ["JPG", "JPEG", "PNG", "WEBP", "GIF"].includes(ext)) {
    return "IMAGE";
  }
  if (["DOC", "DOCX"].includes(ext)) return "WORD";
  if (["XLS", "XLSX", "CSV"].includes(ext)) return "SHEET";
  return ext || "FILE";
}

function formatShortDate(dateStr: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function formatFullDate(dateStr: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long" });
}

export function StudentDocumentsPanel({
  studentId,
  studentName,
  studentCode,
  actorName,
  documents,
  onRefresh,
}: StudentDocumentsPanelProps) {
  const {
    status: vaultStatus,
    backend,
    vaultMeta,
    storageEstimate,
    linkVault,
    unlockVault,
    checkStudentFolderInVault,
    ensureStudentFolderInVault,
    saveDocumentToVault,
    readDocumentFromVault,
    checkDocumentExistsInVault,
    renameDocumentInVault,
    deleteDocumentFromVault,
  } = useLocalVault();

  const resolvedCode = studentCode || buildStudentCode(studentId);
  const isOpfsPhone = backend === "opfs";
  const isReadOnlyUnsupported = vaultStatus === "unsupported";

  const isDocOnThisDevice = React.useCallback(
    (doc: StudentDocument) => {
      if (doc.storageMode !== "local_vault" || !doc.localRelativePath) return false;
      if (!doc.vaultId || !vaultMeta?.vaultId) return true;
      return doc.vaultId === vaultMeta.vaultId;
    },
    [vaultMeta?.vaultId]
  );

  // Local folder & availability state (desktop only)
  const [folderPath, setFolderPath] = React.useState<string | null>(null);
  const [checkingFolder, setCheckingFolder] = React.useState(false);
  const [creatingFolder, setCreatingFolder] = React.useState(false);
  const [availabilityMap, setAvailabilityMap] = React.useState<Record<string, boolean>>({});
  const [verifyingFiles, setVerifyingFiles] = React.useState(false);
  const [busySetup, setBusySetup] = React.useState(false);

  // Multi-file Add Documents modal
  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [pickedFiles, setPickedFiles] = React.useState<File[]>([]);
  const [addCategory, setAddCategory] = React.useState<StudentDocument["category"]>("Other");
  const [customCategory, setCustomCategory] = React.useState("");
  const [savingFiles, setSavingFiles] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Preview dialog
  const [previewDoc, setPreviewDoc] = React.useState<StudentDocument | null>(null);
  const [previewFile, setPreviewFile] = React.useState<File | null>(null);

  // Open Folder guide dialog
  const [folderGuideOpen, setFolderGuideOpen] = React.useState(false);

  // Rename dialog
  const [renameDoc, setRenameDoc] = React.useState<StudentDocument | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [renaming, setRenaming] = React.useState(false);

  // Remove confirmation dialog
  const [removeDoc, setRemoveDoc] = React.useState<StudentDocument | null>(null);
  const [removeFromFolder, setRemoveFromFolder] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);

  const verifyAvailability = React.useCallback(async () => {
    if (isReadOnlyUnsupported || vaultStatus !== "unlocked") return;
    setVerifyingFiles(true);
    try {
      const next: Record<string, boolean> = {};
      for (const doc of documents) {
        if (isDocOnThisDevice(doc) && doc.localRelativePath) {
          next[doc.id] = await checkDocumentExistsInVault(doc.localRelativePath);
        }
      }
      setAvailabilityMap(next);
    } finally {
      setVerifyingFiles(false);
    }
  }, [checkDocumentExistsInVault, documents, isDocOnThisDevice, isReadOnlyUnsupported, vaultStatus]);

  const checkFolder = React.useCallback(async () => {
    if (isReadOnlyUnsupported || vaultStatus !== "unlocked") {
      setFolderPath(null);
      return;
    }
    setCheckingFolder(true);
    try {
      const found = await checkStudentFolderInVault(studentId, studentName);
      setFolderPath(found);
    } finally {
      setCheckingFolder(false);
    }
  }, [checkStudentFolderInVault, isReadOnlyUnsupported, studentId, studentName, vaultStatus]);

  React.useEffect(() => {
    void checkFolder();
  }, [checkFolder]);

  React.useEffect(() => {
    if (!isReadOnlyUnsupported && vaultStatus === "unlocked" && documents.length > 0) {
      void verifyAvailability();
    }
  }, [documents.length, isReadOnlyUnsupported, vaultStatus, verifyAvailability]);

  const handleChooseStorage = async () => {
    setBusySetup(true);
    try {
      const label = getDefaultVaultDeviceLabel(backend);
      const manifest = await linkVault(label);
      if (manifest) {
        pwToast.success(
          isOpfsPhone
            ? `Phone folder storage ready (${manifest.label})`
            : "Local storage connected"
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (!msg.toLowerCase().includes("abort")) {
        pwToast.error("Could not access the selected folder");
      }
    } finally {
      setBusySetup(false);
    }
  };

  const handleUnlockStorage = async () => {
    setBusySetup(true);
    try {
      const ok = await unlockVault();
      if (ok) pwToast.success("Local storage unlocked");
      else pwToast.error("Permission denied. Please allow folder access to continue.");
    } finally {
      setBusySetup(false);
    }
  };

  const handleCreateStudentFolder = async () => {
    setCreatingFolder(true);
    try {
      const created = await ensureStudentFolderInVault(studentName, studentId);
      if (created) {
        setFolderPath(created);
        pwToast.success(`Student folder created: ${created}`);
      } else {
        pwToast.error("Could not create student folder. Please unlock local storage.");
      }
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleConfirmAddFiles = async () => {
    if (pickedFiles.length === 0) return;
    setSavingFiles(true);
    try {
      const categoryDb = CATEGORY_UI_TO_DB[addCategory] || "other";
      const customLabel = customCategory.trim();
      const resolvedLabel =
        addCategory === "Other" && customLabel ? customLabel : addCategory;
      let savedCount = 0;
      for (const file of pickedFiles) {
        const res = await saveDocumentToVault({
          studentId,
          studentName,
          documentType:
            addCategory === "Other"
              ? customLabel || file.name
              : addCategory,
          category: categoryDb,
          file,
        });
        if (res.success) {
          savedCount += 1;
          await logDocumentAudit("document_uploaded_local", res.docId, actorName, {
            fileName: res.relativePath.split("/").pop() || file.name,
            category: resolvedLabel,
          });
        }
      }
      await recalculateStudentDocumentProgress(studentId);
      const updatedFolder = await checkStudentFolderInVault(studentId, studentName);
      if (updatedFolder) setFolderPath(updatedFolder);

      pwToast.success(
        savedCount === 1
          ? "1 document copied to student folder"
          : `${savedCount} documents copied to student folder`
      );
      setPickedFiles([]);
      setCustomCategory("");
      setAddModalOpen(false);
      onRefresh();
    } catch (err) {
      pwToast.error(
        err instanceof Error ? err.message : "Could not copy selected files"
      );
    } finally {
      setSavingFiles(false);
    }
  };

  const handleOpenDocument = async (doc: StudentDocument) => {
    if (isReadOnlyUnsupported) return;
    if (!isDocOnThisDevice(doc)) {
      pwToast.info(`This file is stored on ${doc.vaultLabel || "another device"}.`);
      return;
    }
    if (!doc.localRelativePath) {
      pwToast.error("This document does not have a local file attached yet.");
      return;
    }
    const file = await readDocumentFromVault(doc.localRelativePath);
    if (!file) {
      setAvailabilityMap((prev) => ({ ...prev, [doc.id]: false }));
      pwToast.error("File missing on this device");
      return;
    }
    setPreviewDoc(doc);
    setPreviewFile(file);
  };

  const handleShareDocument = async (doc: StudentDocument) => {
    if (!doc.localRelativePath || !isDocOnThisDevice(doc)) return;
    const file = await readDocumentFromVault(doc.localRelativePath);
    if (!file) {
      pwToast.error("File missing on this device");
      return;
    }
    const result = await shareOrSaveFile(file, doc.fileName);
    if (result === "downloaded") {
      pwToast.success("Saved to device downloads");
    }
  };

  const handleDownloadLocal = () => {
    if (!previewFile || !previewDoc) return;
    void shareOrSaveFile(previewFile, previewDoc.fileName);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameDoc || !renameDoc.localRelativePath || !renameValue.trim()) return;
    setRenaming(true);
    try {
      const res = await renameDocumentInVault(
        renameDoc.id,
        renameDoc.localRelativePath,
        renameValue.trim()
      );
      if (!res.success) {
        pwToast.error(res.error || "Could not rename document");
        return;
      }
      pwToast.success(`Renamed to ${res.finalFileName}`);
      setRenameDoc(null);
      setRenameValue("");
      onRefresh();
    } finally {
      setRenaming(false);
    }
  };

  const handleRemove = async () => {
    if (!removeDoc || removing) return;
    setRemoving(true);
    try {
      const metadataOnly = !removeFromFolder;
      const ok = await deleteDocumentFromVault(
        removeDoc.id,
        removeDoc.localRelativePath,
        metadataOnly
      );
      if (!ok) {
        pwToast.error("Could not remove document");
        return;
      }
      await recalculateStudentDocumentProgress(studentId);
      pwToast.success(
        metadataOnly
          ? "Removed from student list (files kept safely)"
          : "Removed from list and student folder copy (original file untouched)"
      );
      setRemoveDoc(null);
      setRemoveFromFolder(false);
      onRefresh();
    } finally {
      setRemoving(false);
    }
  };

  // ── 1. FALLBACK READ-ONLY VIEW (UNSUPPORTED BROWSERS ONLY) ──────────────────
  if (isReadOnlyUnsupported) {
    return (
      <section className="glass-panel p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--pw-ink-muted)]">
            Student Documents
          </p>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[18px] font-bold text-[var(--pw-ink)]">{studentName}</h3>
            <span className="text-[12px] font-medium text-[var(--pw-ink-muted)] tabular-nums">
              {resolvedCode}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1 text-[12px] text-[var(--pw-ink-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--pw-orange)]" aria-hidden="true" />
              Stored on office computer
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {documents.length} {documents.length === 1 ? "Document" : "Documents"}
            </span>
          </div>
        </div>

        {documents.length === 0 ? (
          <div className="rounded-[14px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] p-5 text-center">
            <p className="text-[13px] font-medium text-[var(--pw-ink)]">No documents listed yet</p>
            <p className="text-[12px] text-[var(--pw-ink-muted)] mt-1">
              Documents added on the office computer will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--pw-border)] rounded-[14px] border border-[var(--pw-border)] bg-[var(--pw-surface)] overflow-hidden">
            {documents.map((doc) => {
              const isMissing = doc.pendingLocalDelete || doc.storageMode === "requested";
              return (
                <div key={doc.id} className="px-4 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[var(--pw-ink)] break-words [overflow-wrap:anywhere]">
                      {doc.fileName}
                    </p>
                    <p className="text-[12px] text-[var(--pw-ink-muted)] mt-0.5">
                      {getFileTypeLabel(doc)} · {formatFullDate(doc.uploadDate)}
                    </p>
                    {isMissing && (
                      <p className="text-[11px] font-medium text-[var(--pw-warning)] mt-1">
                        File missing on office computer
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p className="text-[12px] text-[var(--pw-ink-muted)] leading-relaxed pt-1 border-t border-[var(--pw-border)]">
          These documents are stored locally on the office computer. Open them through the desktop CRM.
        </p>
      </section>
    );
  }

  // ── 2. FIRST-TIME SETUP (DESKTOP FOLDER OR PHONE OPFS STORAGE) ──────────────
  if (vaultStatus === "unlinked") {
    return (
      <section className="glass-panel p-5 sm:p-10 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-[14px] bg-[var(--pw-orange-subtle)] border border-[var(--pw-orange)]/25 flex items-center justify-center text-[var(--pw-orange-text)]">
          {isOpfsPhone ? <Smartphone className="h-6 w-6" /> : <HardDrive className="h-6 w-6" />}
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--pw-ink-muted)]">
            {isOpfsPhone ? "On-Device Phone Storage" : "Local Document Storage"}
          </p>
          <h3 className="text-[18px] sm:text-[20px] font-bold text-[var(--pw-ink)] leading-snug">
            {isOpfsPhone
              ? "Organize student folders directly on this phone."
              : "Keep student documents organized securely on this computer."}
          </h3>
          <p className="text-[13px] text-[var(--pw-ink-secondary)] leading-relaxed">
            {isOpfsPhone
              ? "Creates private Student Name folders inside this app on your phone (zero cloud storage). Use Share anytime to send files to WhatsApp or save to Files."
              : "Select your main folder once (for example, D:\\Pathway CRM Documents). Student folders will be created automatically inside it."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <PwButton variant="primary" size="md" loading={busySetup} onClick={handleChooseStorage}>
            {isOpfsPhone ? (
              <>
                <Smartphone className="h-4 w-4" /> Enable Phone Storage
              </>
            ) : (
              <>
                <FolderOpen className="h-4 w-4" /> Choose Storage Location
              </>
            )}
          </PwButton>
        </div>
      </section>
    );
  }

  // ── 3. DESKTOP LOCKED (PERMISSION NEEDED AFTER RESTART) ─────────────────────
  if (vaultStatus === "locked") {
    return (
      <section className="glass-panel p-8 sm:p-10 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-[14px] bg-[var(--pw-warning-subtle)] border border-[var(--pw-warning)]/25 flex items-center justify-center text-[var(--pw-warning)]">
          <Lock className="h-6 w-6" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--pw-ink-muted)]">
            Local Document Storage
          </p>
          <h3 className="text-[18px] font-bold text-[var(--pw-ink)]">
            Folder access needs permission
          </h3>
          <p className="text-[13px] text-[var(--pw-ink-secondary)]">
            Click below to reconnect your office document folder and view {studentName}&apos;s files.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <PwButton variant="primary" size="md" loading={busySetup} onClick={handleUnlockStorage}>
            <Unlock className="h-4 w-4" /> Unlock Storage
          </PwButton>
          <PwButton variant="secondary" size="md" loading={busySetup} onClick={handleChooseStorage}>
            Change Folder
          </PwButton>
        </div>
      </section>
    );
  }

  // ── 4. DESKTOP STUDENT FOLDER MISSING ───────────────────────────────────────
  if (!checkingFolder && !folderPath && documents.length === 0) {
    return (
      <section className="glass-panel p-8 sm:p-10 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-[14px] bg-[var(--pw-orange-subtle)] border border-[var(--pw-orange)]/25 flex items-center justify-center text-[var(--pw-orange-text)]">
          <FolderPlus className="h-6 w-6" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--pw-ink-muted)]">
            No Document Folder
          </p>
          <h3 className="text-[18px] font-bold text-[var(--pw-ink)]">
            Create a dedicated folder to organize this student&apos;s documents.
          </h3>
          <p className="text-[13px] text-[var(--pw-ink-secondary)]">
            {studentName} · {resolvedCode}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <PwButton
            variant="primary"
            size="md"
            loading={creatingFolder}
            onClick={handleCreateStudentFolder}
          >
            <Plus className="h-4 w-4" /> Create Student Folder
          </PwButton>
        </div>
      </section>
    );
  }

  // ── 5. CONNECTED STUDENT DOCUMENTS VIEW (DESKTOP & PHONE) ───────────────────
  return (
    <section className="glass-panel p-4 sm:p-6 space-y-4 sm:space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--pw-ink-muted)]">
            Student Documents
          </p>
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="text-[18px] sm:text-[20px] font-bold text-[var(--pw-ink)] break-words">
              {studentName}
            </h3>
            <span className="text-[12.5px] sm:text-[13px] font-medium text-[var(--pw-ink-muted)] tabular-nums">
              {resolvedCode}
            </span>
          </div>
          <p className="text-[12px] sm:text-[12.5px] text-[var(--pw-success)] inline-flex flex-wrap items-center gap-1.5 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isOpfsPhone ? "Phone Storage: Ready" : "Local Storage: Connected"}</span>
            {vaultMeta?.label ? (
              <span className="text-[var(--pw-ink-muted)] font-normal">
                · {vaultMeta.label}
              </span>
            ) : null}
            {isOpfsPhone && storageEstimate && storageEstimate.usageBytes > 0 ? (
              <span className="text-[var(--pw-ink-muted)] font-normal tabular-nums">
                · {formatBytesSize(storageEstimate.usageBytes, false)} used
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PwButton
            variant="primary"
            size="sm"
            onClick={() => {
              setPickedFiles([]);
              setAddCategory("Other");
              setCustomCategory("");
              setAddModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add Documents
          </PwButton>
          {!isOpfsPhone && folderPath ? (
            <PwButton variant="secondary" size="sm" onClick={() => setFolderGuideOpen(true)}>
              <FolderOpen className="h-4 w-4" /> Open Folder
            </PwButton>
          ) : !folderPath ? (
            <PwButton
              variant="secondary"
              size="sm"
              loading={creatingFolder}
              onClick={handleCreateStudentFolder}
            >
              <FolderPlus className="h-4 w-4" /> Create Folder
            </PwButton>
          ) : null}
          {!isOpfsPhone && (
            <PwButton
              variant="secondary"
              size="sm"
              loading={busySetup}
              onClick={async () => {
                const confirmed = window.confirm(
                  "Choose a different main folder on this computer? Files already saved in the previous folder will NOT be moved or deleted."
                );
                if (!confirmed) return;
                await handleChooseStorage();
                void checkFolder();
                void verifyAvailability();
              }}
            >
              <HardDrive className="h-4 w-4" /> Change Folder
            </PwButton>
          )}
          <PwButton
            variant="ghost"
            size="icon"
            onClick={() => {
              onRefresh();
              void verifyAvailability();
            }}
            aria-label="Refresh document list"
            title="Refresh and verify local files"
          >
            <RefreshCw className={`h-4 w-4 ${verifyingFiles ? "animate-spin" : ""}`} />
          </PwButton>
        </div>
      </div>

      {/* Document Table / Mobile Cards */}
      <div className="rounded-[14px] border border-[var(--pw-border)] bg-[var(--pw-surface)] overflow-hidden">
        <div className="hidden sm:grid grid-cols-[1fr_90px_90px_250px] gap-3 px-4 py-2.5 border-b border-[var(--pw-border)] text-[11px] font-semibold uppercase tracking-wider text-[var(--pw-ink-muted)]">
          <span>Document Name</span>
          <span>Type</span>
          <span>Date</span>
          <span className="text-right">Actions</span>
        </div>

        {documents.length === 0 ? (
          <div className="p-6 sm:p-8 text-center space-y-2">
            <FileText className="h-7 w-7 mx-auto text-[var(--pw-ink-muted)]" />
            <p className="text-[14px] font-semibold text-[var(--pw-ink)]">No documents yet</p>
            <p className="text-[12.5px] text-[var(--pw-ink-muted)]">
              {isOpfsPhone
                ? "Tap Add Documents to save files from Photos, Camera, or Files into this student's folder on your phone."
                : "Click Add Documents to copy downloaded files into this student's folder."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--pw-border)]">
            {documents.map((doc) => {
              const onThisDevice = isDocOnThisDevice(doc);
              const checked = onThisDevice && doc.id in availabilityMap;
              const exists = availabilityMap[doc.id];
              const isMissing = checked && !exists;
              return (
                <div
                  key={doc.id}
                  className="px-3.5 sm:px-4 py-3 flex flex-col sm:grid sm:grid-cols-[1fr_90px_90px_250px] sm:items-center gap-2 sm:gap-3 hover:bg-[var(--pw-surface-subtle)]/50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[var(--pw-ink)] break-words [overflow-wrap:anywhere]">
                      {doc.fileName}
                    </p>
                    <p className="text-[11.5px] text-[var(--pw-ink-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                      <span>
                        {doc.category === "Other" &&
                        doc.documentType &&
                        doc.documentType !== doc.fileName
                          ? doc.documentType
                          : doc.category}
                      </span>
                      <span>·</span>
                      <span>{doc.fileSize}</span>
                      <span className="sm:hidden">· {getFileTypeLabel(doc)} · {formatShortDate(doc.uploadDate)}</span>
                      {!onThisDevice && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#E99445]/15 border border-[#E99445]/25 px-2 py-0.5 text-[10.5px] font-medium text-[#8B5912]">
                          Saved on {doc.vaultLabel || "another device"}
                        </span>
                      )}
                      {isMissing && (
                        <span className="inline-flex items-center gap-1 text-[var(--pw-warning)] font-medium">
                          <AlertTriangle className="h-3 w-3" /> File missing on this device
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="hidden sm:inline text-[12px] font-medium text-[var(--pw-ink-secondary)]">
                    {getFileTypeLabel(doc)}
                  </span>
                  <span className="hidden sm:inline text-[12px] text-[var(--pw-ink-muted)] tabular-nums">
                    {formatShortDate(doc.uploadDate)}
                  </span>
                  <div className="flex flex-wrap sm:justify-end items-center gap-1.5 pt-1 sm:pt-0">
                    {onThisDevice ? (
                      <>
                        <PwButton
                          variant="secondary"
                          size="sm"
                          disabled={isMissing}
                          onClick={() => handleOpenDocument(doc)}
                        >
                          <Eye className="h-3.5 w-3.5" /> Open
                        </PwButton>
                        <PwButton
                          variant="ghost"
                          size="icon"
                          disabled={isMissing || !doc.localRelativePath}
                          onClick={() => void handleShareDocument(doc)}
                          aria-label={`Share or save ${doc.fileName}`}
                          title="Share / Save to device"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </PwButton>
                        <PwButton
                          variant="ghost"
                          size="icon"
                          disabled={isMissing || !doc.localRelativePath}
                          onClick={() => {
                            setRenameDoc(doc);
                            setRenameValue(doc.fileName);
                          }}
                          aria-label={`Rename ${doc.fileName}`}
                          title="Rename"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </PwButton>
                      </>
                    ) : (
                      <span className="text-[11px] font-medium text-[#77736C] px-1">
                        Open on host device
                      </span>
                    )}
                    <PwButton
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setRemoveFromFolder(false);
                        setRemoveDoc(doc);
                      }}
                      aria-label={`Remove ${doc.fileName}`}
                      title="Remove"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--pw-danger)]" />
                    </PwButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="text-[12px] text-[var(--pw-ink-muted)] leading-relaxed">
        {documents.length} {documents.length === 1 ? "Document" : "Documents"}
        {isOpfsPhone
          ? " · Files added here stay privately on this phone (zero cloud upload). Use the share button to send to WhatsApp or save to Files."
          : ""}
      </p>

      {/* Add Documents Modal (Multi-file copy workflow) */}
      <PwModal
        open={addModalOpen}
        onOpenChange={(open) => {
          if (!savingFiles) setAddModalOpen(open);
        }}
        title="Add Documents"
        description="Select downloaded files from your computer. They will be copied safely into the student folder — original files are never moved or deleted."
        size="md"
      >
        <div className="space-y-4">
          <PwSelect
            label="Category"
            value={addCategory}
            onChange={(e) => {
              const next = e.target.value as StudentDocument["category"];
              setAddCategory(next);
              if (next !== "Other") setCustomCategory("");
            }}
          >
            <option value="Passport">Passport</option>
            <option value="Academic transcripts">Academic transcripts</option>
            <option value="English test">English test</option>
            <option value="Financial documents">Financial documents</option>
            <option value="SOP">SOP / LOR</option>
            <option value="Visa documents">Visa documents</option>
            <option value="Other">Other / Write your own</option>
          </PwSelect>

          {addCategory === "Other" && (
            <PwInput
              label="Custom category"
              placeholder="e.g. Medical Certificate, Offer Letter, Experience Letter"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
            />
          )}

          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
              className="hidden"
              onChange={(e) => {
                const list = Array.from(e.target.files || []);
                setPickedFiles(list);
              }}
            />
            <PwButton
              type="button"
              variant="secondary"
              size="md"
              className="w-full"
              onClick={() => fileInputRef.current?.click()}
            >
              <FolderOpen className="h-4 w-4" /> Choose Files from Computer
            </PwButton>
          </div>

          {pickedFiles.length > 0 && (
            <div className="rounded-[12px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] divide-y divide-[var(--pw-border)] max-h-52 overflow-y-auto">
              {pickedFiles.map((f, idx) => (
                <div key={`${f.name}-${idx}`} className="px-3 py-2 flex items-start justify-between gap-3 text-[12.5px]">
                  <span className="font-medium text-[var(--pw-ink)] break-words [overflow-wrap:anywhere] min-w-0">
                    {f.name}
                  </span>
                  <span className="text-[var(--pw-ink-muted)] shrink-0 tabular-nums">
                    {getFileTypeLabel({ fileName: f.name, mimeType: f.type })} ·{" "}
                    {formatBytesSize(f.size, false)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => setAddModalOpen(false)}
              disabled={savingFiles}
            >
              Cancel
            </PwButton>
            <PwButton
              type="button"
              variant="primary"
              loading={savingFiles}
              disabled={pickedFiles.length === 0}
              onClick={handleConfirmAddFiles}
            >
              {pickedFiles.length > 0
                ? `Copy ${pickedFiles.length} ${pickedFiles.length === 1 ? "File" : "Files"} to Folder`
                : "Copy to Folder"}
            </PwButton>
          </div>
        </div>
      </PwModal>

      {/* Open Folder Guide Modal */}
      <PwModal
        open={folderGuideOpen}
        onOpenChange={setFolderGuideOpen}
        title="Student Folder Location"
        description="Web browsers cannot open Windows File Explorer directly for security reasons. Use this folder path inside your selected storage location."
        size="sm"
        footer={
          <>
            <PwButton variant="secondary" size="sm" onClick={() => setFolderGuideOpen(false)}>
              Close
            </PwButton>
            <PwButton
              variant="primary"
              size="sm"
              onClick={async () => {
                if (folderPath && navigator.clipboard) {
                  await navigator.clipboard.writeText(folderPath);
                  pwToast.success("Folder path copied");
                }
                setFolderGuideOpen(false);
              }}
            >
              <Copy className="h-3.5 w-3.5" /> Copy Path
            </PwButton>
          </>
        }
      >
        <div className="space-y-3">
          <div className="rounded-[12px] border border-[#8F8270]/25 bg-white/55 px-3.5 py-3 text-[13px] font-medium text-[#33312E] break-all">
            {folderPath || `Students/${resolvedCode}`}
          </div>
          <p className="text-[12px] text-[#6B665F] leading-relaxed">
            Want to switch to a different folder on this computer? Click <strong>Change Folder</strong> in the top bar. Existing files stay safely where they are.
          </p>
        </div>
      </PwModal>

      {/* Rename Modal */}
      <PwModal
        open={Boolean(renameDoc)}
        onOpenChange={(open) => !open && setRenameDoc(null)}
        title="Rename Document"
        description="This renames both the file inside the student folder and its record."
        size="sm"
      >
        <form onSubmit={handleRenameSubmit} className="space-y-4">
          <PwInput
            label="New filename"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            required
          />
          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#8F8270]/18">
            <PwButton type="button" variant="secondary" size="sm" onClick={() => setRenameDoc(null)}>
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" size="sm" loading={renaming}>
              Rename
            </PwButton>
          </div>
        </form>
      </PwModal>

      {/* Remove Confirmation Modal */}
      <PwModal
        open={Boolean(removeDoc)}
        onOpenChange={(open) => {
          if (!open && !removing) {
            setRemoveDoc(null);
            setRemoveFromFolder(false);
          }
        }}
        title="Remove Document"
        description="Removes this document from the student's CRM list. Your original file on this computer stays untouched at its original path."
        size="sm"
        footer={
          <>
            <PwButton
              type="button"
              variant="secondary"
              size="sm"
              disabled={removing}
              onClick={() => {
                setRemoveDoc(null);
                setRemoveFromFolder(false);
              }}
            >
              Cancel
            </PwButton>
            <PwButton
              type="button"
              variant="danger"
              size="sm"
              loading={removing}
              onClick={handleRemove}
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              <span>Remove Document</span>
            </PwButton>
          </>
        }
      >
        <div className="space-y-4">
          {removeDoc && (
            <div className="rounded-[12px] border border-[#8F8270]/22 bg-white/55 px-3.5 py-2.5 flex items-start gap-2.5 min-w-0">
              <FileText className="h-4 w-4 text-[#B45D14] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="text-[13px] font-medium text-[#33312E] leading-snug break-all min-w-0">
                {removeDoc.fileName}
              </span>
            </div>
          )}

          <label className="flex items-start gap-3 rounded-[12px] border border-[#8F8270]/22 bg-white/45 px-3.5 py-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={removeFromFolder}
              disabled={removing}
              onChange={(e) => setRemoveFromFolder(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#E99445] shrink-0 cursor-pointer"
            />
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-[#33312E] leading-snug">
                Also remove the copy from this student&apos;s folder
              </span>
              <span className="block text-[11.5px] text-[#6B665F] leading-snug mt-0.5">
                Leave unchecked to keep the copied file inside the student folder. Your original downloaded file is never deleted.
              </span>
            </span>
          </label>
        </div>
      </PwModal>

      {/* Preview Dialog */}
      <DocumentPreviewDialog
        doc={previewDoc}
        previewFile={previewFile}
        canAccessLocalFile={Boolean(previewFile)}
        onClose={() => {
          setPreviewDoc(null);
          setPreviewFile(null);
        }}
        onDownloadLocal={handleDownloadLocal}
      />
    </section>
  );
}
