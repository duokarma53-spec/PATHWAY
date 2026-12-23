import { createClient } from "@/lib/supabase/client";
import type {
  DocumentCategoryDb,
  DocumentStatusDb,
  StudentDocument,
} from "@/lib/crm-types";

export const CATEGORY_UI_TO_DB: Record<StudentDocument["category"], DocumentCategoryDb> = {
  Passport: "passport",
  "Academic transcripts": "academic_transcripts",
  "English test": "english_test",
  "Financial documents": "financial_documents",
  SOP: "sop_lor",
  "Visa documents": "visa_forms",
  Other: "other",
};

export const CATEGORY_DB_TO_UI: Record<string, StudentDocument["category"]> = {
  passport: "Passport",
  academic_transcripts: "Academic transcripts",
  english_test: "English test",
  financial_documents: "Financial documents",
  sop_lor: "SOP",
  visa_forms: "Visa documents",
  other: "Other",
};

export const STATUS_DB_TO_UI: Record<string, StudentDocument["status"]> = {
  requested: "Requested",
  under_review: "Under Review",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
};

export const STATUS_UI_TO_DB: Record<StudentDocument["status"], DocumentStatusDb> = {
  Requested: "requested",
  "Under Review": "under_review",
  Approved: "approved",
  Rejected: "rejected",
  Expired: "expired",
};

export function formatBytesSize(bytesOrKb: number, isKb = true): string {
  const bytes = isKb ? bytesOrKb * 1024 : bytesOrKb;
  if (!bytes || bytes <= 0) return "Pending";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapDbDocumentToUi(row: any): StudentDocument {
  const studentObj = row.students || row.student;
  const studentName = studentObj
    ? `${studentObj.first_name || ""} ${studentObj.last_name || ""}`.trim() || "Student"
    : row.student_name || "Student";

  const catDb = (row.category || "other") as DocumentCategoryDb;
  const statusDb = (row.status || "under_review") as DocumentStatusDb;
  const sizeKb = Number(row.file_size_kb || 0);

  return {
    id: row.id,
    studentId: row.student_id || "",
    studentName,
    documentType: row.document_type || CATEGORY_DB_TO_UI[catDb] || "Document",
    category: CATEGORY_DB_TO_UI[catDb] || "Other",
    categoryDb: catDb,
    fileName: row.file_name || "Unnamed_Document",
    fileSizeKb: sizeKb,
    fileSize: row.storage_mode === "requested" ? "Requested" : formatBytesSize(sizeKb, true),
    mimeType: row.mime_type || "application/octet-stream",
    storageMode: row.storage_mode === "requested" ? "requested" : "local_vault",
    vaultId: row.vault_id || null,
    vaultLabel: row.vault_label || null,
    localRelativePath: row.local_relative_path || null,
    fileHashSha256: row.file_hash_sha256 || null,
    pendingLocalDelete: Boolean(row.pending_local_delete),
    uploadDate: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : "",
    expiryDate: row.expiry_date ? String(row.expiry_date).slice(0, 10) : undefined,
    status: STATUS_DB_TO_UI[statusDb] || "Under Review",
    statusDb,
    verified: Boolean(row.is_verified || statusDb === "approved"),
    notes: row.notes || undefined,
    rejectionReason: row.rejection_reason || undefined,
  };
}

export async function recalculateStudentDocumentProgress(studentId: string): Promise<void> {
  if (!studentId) return;
  try {
    const supabase = createClient();
    const { data } = await supabase
      .from("documents")
      .select("status")
      .eq("student_id", studentId)
      .eq("pending_local_delete", false);

    if (!data || data.length === 0) {
      await supabase.from("students").update({ document_progress: 0 }).eq("id", studentId);
      return;
    }

    const approved = data.filter((d) => d.status === "approved").length;
    const pct = Math.min(100, Math.round((approved / data.length) * 100));
    await supabase.from("students").update({ document_progress: pct }).eq("id", studentId);
  } catch {
    // Non-fatal
  }
}

export async function logDocumentAudit(
  action: string,
  entityId: string,
  actorName: string,
  details: Record<string, unknown>
): Promise<void> {
  try {
    const supabase = createClient();
    await supabase.from("audit_logs").insert([
      {
        action,
        entity_type: "document",
        entity_id: entityId,
        actor_name: actorName || "Staff",
        details,
      },
    ]);
  } catch {
    // Non-fatal
  }
}

export function exportVaultManifestJson(
  documents: StudentDocument[],
  vaultLabel?: string | null
): void {
  const manifest = {
    exportedAt: new Date().toISOString(),
    vaultLabel: vaultLabel || "All Vaults",
    totalDocuments: documents.length,
    documents: documents.map((d) => ({
      id: d.id,
      studentId: d.studentId,
      studentName: d.studentName,
      category: d.category,
      fileName: d.fileName,
      fileSizeKb: d.fileSizeKb,
      sha256: d.fileHashSha256,
      storageMode: d.storageMode,
      vaultId: d.vaultId,
      vaultLabel: d.vaultLabel,
      localRelativePath: d.localRelativePath,
      status: d.status,
      uploadDate: d.uploadDate,
    })),
  };

  const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `pathway_vault_manifest_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
