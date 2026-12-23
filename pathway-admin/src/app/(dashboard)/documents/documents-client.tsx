"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  FileText,
  Search,
  Upload,
  Download,
  Eye,
  Trash2,
  Lock,
  Plus,
  Loader2,
  FilePlus2,
  HardDrive,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/ui/status-badge"
import type { StudentDocument } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { useLocalVault } from "@/lib/local-vault/vault-context"
import {
  CATEGORY_UI_TO_DB,
  STATUS_UI_TO_DB,
  logDocumentAudit,
  mapDbDocumentToUi,
  recalculateStudentDocumentProgress,
} from "@/lib/local-vault/documents-service"
import { VaultBanner } from "@/components/documents/vault-banner"
import { DocumentPreviewDialog } from "@/components/documents/document-preview-dialog"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

interface StudentSummary {
  id: string
  name: string
  destination: string
  documentProgress: number
}

export function DocumentsClientView() {
  const { profile } = useAdminProfile()
  const {
    status: vaultStatus,
    vaultMeta,
    linkVault,
    unlockVault,
    saveDocumentToVault,
    readDocumentFromVault,
    deleteDocumentFromVault,
  } = useLocalVault()

  const [documents, setDocuments] = React.useState<StudentDocument[]>([])
  const [students, setStudents] = React.useState<StudentSummary[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState("ALL")
  const [statusFilter, setStatusFilter] = React.useState("ALL")

  // Upload / Request modal state
  const [showUploadModal, setShowUploadModal] = React.useState(false)
  const [modalMode, setModalMode] = React.useState<"upload" | "request">("upload")
  const [fulfillingDoc, setFulfillingDoc] = React.useState<StudentDocument | null>(null)
  const [selectedStudentId, setSelectedStudentId] = React.useState("")
  const [docCategory, setDocCategory] = React.useState<StudentDocument["category"]>("Passport")
  const [docTitle, setDocTitle] = React.useState("")
  const [expiryDate, setExpiryDate] = React.useState("")
  const [notes, setNotes] = React.useState("")
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  // Preview modal state
  const [previewDoc, setPreviewDoc] = React.useState<StudentDocument | null>(null)
  const [previewFile, setPreviewFile] = React.useState<File | null>(null)
  const [verifying, setVerifying] = React.useState(false)

  const fetchAll = React.useCallback(async () => {
    try {
      const supabase = createClient()
      const [docsRes, studentsRes] = await Promise.all([
        supabase
          .from("documents")
          .select("*, students(first_name, last_name)")
          .eq("pending_local_delete", false)
          .order("created_at", { ascending: false }),
        supabase
          .from("students")
          .select("id, first_name, last_name, target_country, document_progress")
          .order("created_at", { ascending: false }),
      ])

      if (docsRes.data) {
        setDocuments(docsRes.data.map(mapDbDocumentToUi))
      }

      if (studentsRes.data) {
        const mappedStudents: StudentSummary[] = studentsRes.data.map((s) => ({
          id: s.id,
          name: `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student",
          destination: s.target_country || "Study Abroad",
          documentProgress: Number(s.document_progress || 0),
        }))
        setStudents(mappedStudents)
        if (mappedStudents.length > 0 && !selectedStudentId) {
          setSelectedStudentId(mappedStudents[0].id)
        }
      }
    } catch (err) {
      console.error("Failed to fetch documents:", err)
    } finally {
      setLoading(false)
    }
  }, [selectedStudentId])

  React.useEffect(() => {
    fetchAll()
    const supabase = createClient()
    const channel = supabase
      .channel("documents-vault-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "documents" }, () => fetchAll())
      .on("postgres_changes", { event: "*", schema: "public", table: "students" }, () => fetchAll())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchAll])

  const filteredDocs = React.useMemo(() => {
    return documents.filter((d) => {
      const q = search.toLowerCase()
      const matchSearch =
        q === "" ||
        d.fileName.toLowerCase().includes(q) ||
        d.studentName.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        (d.vaultLabel || "").toLowerCase().includes(q)

      const matchCategory = categoryFilter === "ALL" || d.category === categoryFilter
      const matchStatus = statusFilter === "ALL" || d.status === statusFilter

      return matchSearch && matchCategory && matchStatus
    })
  }, [documents, search, categoryFilter, statusFilter])

  const canReadDocLocally = React.useCallback(
    (doc: StudentDocument) => {
      if (doc.storageMode !== "local_vault" || !doc.localRelativePath) return false
      if (vaultStatus !== "unlocked" || !vaultMeta) return false
      return !doc.vaultId || doc.vaultId === vaultMeta.vaultId
    },
    [vaultStatus, vaultMeta]
  )

  const handleOpenPreview = async (doc: StudentDocument) => {
    if (vaultStatus === "locked" && doc.storageMode === "local_vault") {
      const unlocked = await unlockVault()
      if (!unlocked) {
        setPreviewDoc(doc)
        setPreviewFile(null)
        return
      }
    }

    if (canReadDocLocally(doc) && doc.localRelativePath) {
      const file = await readDocumentFromVault(doc.localRelativePath)
      setPreviewFile(file)
    } else {
      setPreviewFile(null)
    }
    setPreviewDoc(doc)
  }

  const handleDownloadLocal = async (doc: StudentDocument, existingFile?: File | null) => {
    if (!canReadDocLocally(doc) || !doc.localRelativePath) {
      toast.error(`Stored locally on ${doc.vaultLabel || "the office laptop"}. Cannot download here.`)
      return
    }
    const file = existingFile || (await readDocumentFromVault(doc.localRelativePath))
    if (!file) {
      toast.error("File not found in the linked laptop folder.")
      return
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement("a")
    a.href = url
    a.download = doc.fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleVerify = async (doc: StudentDocument, nextStatus: "Approved" | "Rejected") => {
    const supabase = createClient()
    const statusDb = STATUS_UI_TO_DB[nextStatus]
    const isVerified = nextStatus === "Approved"

    setDocuments((prev) =>
      prev.map((d) =>
        d.id === doc.id ? { ...d, status: nextStatus, statusDb, verified: isVerified } : d
      )
    )

    const { error } = await supabase
      .from("documents")
      .update({
        status: statusDb,
        is_verified: isVerified,
        updated_at: new Date().toISOString(),
      })
      .eq("id", doc.id)

    if (error) {
      toast.error("Failed to update verification status")
      fetchAll()
      return
    }

    await recalculateStudentDocumentProgress(doc.studentId)
    await logDocumentAudit(`document_${statusDb}`, doc.id, profile.name, {
      fileName: doc.fileName,
      studentName: doc.studentName,
    })
    toast.success(`Document marked as ${nextStatus}`)
  }

  const handleDeleteDocument = async (doc: StudentDocument) => {
    const promptMsg =
      doc.storageMode === "local_vault"
        ? `Delete "${doc.fileName}"? On the host laptop it will be moved safely into _trash/.`
        : `Delete document request "${doc.fileName}"?`
    if (!window.confirm(promptMsg)) return

    setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
    await deleteDocumentFromVault(doc.id, doc.localRelativePath)
    await recalculateStudentDocumentProgress(doc.studentId)
    await logDocumentAudit("document_deleted", doc.id, profile.name, {
      fileName: doc.fileName,
      studentName: doc.studentName,
    })
    toast.success(`Document "${doc.fileName}" removed`)
  }

  const openUploadModal = (mode: "upload" | "request", targetDoc?: StudentDocument) => {
    setModalMode(mode)
    setFulfillingDoc(targetDoc || null)
    if (targetDoc) {
      setSelectedStudentId(targetDoc.studentId)
      setDocCategory(targetDoc.category)
      setDocTitle(targetDoc.documentType)
      setExpiryDate(targetDoc.expiryDate || "")
      setNotes(targetDoc.notes || "")
    } else {
      setDocTitle("")
      setExpiryDate("")
      setNotes("")
    }
    setSelectedFile(null)
    setShowUploadModal(true)
  }

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedStudentId) {
      toast.error("Please select or create a student first")
      return
    }

    setSubmitting(true)
    try {
      const supabase = createClient()
      const categoryDb = CATEGORY_UI_TO_DB[docCategory]

      if (modalMode === "request") {
        const label = docTitle.trim() || `${docCategory} (Requested)`
        const { data, error } = await supabase
          .from("documents")
          .insert([
            {
              student_id: selectedStudentId,
              document_type: label,
              category: categoryDb,
              file_name: label,
              file_url: null,
              file_size_kb: 0,
              storage_mode: "requested",
              status: "requested",
              is_verified: false,
              expiry_date: expiryDate || null,
              notes: notes || null,
            },
          ])
          .select("id")
          .single()

        if (error) throw error
        await recalculateStudentDocumentProgress(selectedStudentId)
        await logDocumentAudit("document_requested", data?.id || selectedStudentId, profile.name, {
          category: docCategory,
          label,
        })
        toast.success("Document request added to student checklist")
        setShowUploadModal(false)
        fetchAll()
        return
      }

      // Upload mode -> save directly to laptop Local Vault
      if (!selectedFile) {
        toast.error("Please choose a file from your computer")
        return
      }

      if (vaultStatus === "unlinked") {
        const linked = await linkVault("Office Laptop Vault")
        if (!linked) return
      } else if (vaultStatus === "locked") {
        const unlocked = await unlockVault()
        if (!unlocked) return
      } else if (vaultStatus === "unsupported") {
        toast.error("Raw files can only be uploaded from a desktop Chrome/Edge browser. Use 'Request Document' from mobile.")
        return
      }

      const result = await saveDocumentToVault({
        docId: fulfillingDoc?.id,
        studentId: selectedStudentId,
        documentType: docTitle.trim() || docCategory,
        category: categoryDb,
        file: selectedFile,
        expiryDate: expiryDate || null,
        notes: notes || null,
      })

      if (!result.success) {
        toast.error(result.error || "Failed to save file locally")
        return
      }

      await recalculateStudentDocumentProgress(selectedStudentId)
      await logDocumentAudit("document_uploaded_local", result.docId, profile.name, {
        fileName: selectedFile.name,
        category: docCategory,
        sha256: result.sha256.slice(0, 12),
      })

      if (result.queuedOffline) {
        toast.warning("Saved locally to laptop SSD — metadata queued to sync once online")
      } else {
        toast.success("Saved to Laptop Local Vault & synced metadata to Supabase")
      }

      setShowUploadModal(false)
      setFulfillingDoc(null)
      setSelectedFile(null)
      fetchAll()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Operation failed")
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyIntegrity = async () => {
    if (vaultStatus !== "unlocked" || !vaultMeta) return
    setVerifying(true)
    try {
      const myDocs = documents.filter(
        (d) => d.storageMode === "local_vault" && d.vaultId === vaultMeta.vaultId && d.localRelativePath
      )
      let present = 0
      let missing = 0
      for (const d of myDocs) {
        const file = d.localRelativePath ? await readDocumentFromVault(d.localRelativePath) : null
        if (file) present += 1
        else missing += 1
      }
      if (missing === 0) {
        toast.success(`Verified ${present} local documents — all files intact on disk`)
      } else {
        toast.warning(`Verified ${present} files intact, ${missing} missing from disk`)
      }
    } finally {
      setVerifying(false)
    }
  }

  const approvedCount = documents.filter((d) => d.status === "Approved").length
  const pendingCount = documents.filter((d) => d.status === "Under Review").length
  const requestedCount = documents.filter((d) => d.status === "Requested").length
  const rejectedCount = documents.filter((d) => d.status === "Rejected").length

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--ds-text)]">
              Document Vault &amp; Verification
            </h1>
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-xs font-bold border border-[var(--ds-accent)]">
              {documents.length} Records Synced
            </span>
          </div>
          <p className="text-xs md:text-sm text-[var(--ds-text-secondary)] mt-1">
            Heavy student files live on your Laptop Local Vault; metadata &amp; verification sync across devices via Supabase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => openUploadModal("request")}
            className="border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text)] hover:bg-white/5 rounded-[8px] text-xs h-9 px-3.5"
          >
            <FilePlus2 className="h-4 w-4 mr-1.5 text-[var(--ds-warning)]" /> Request Document
          </Button>
          {vaultStatus !== "unsupported" && (
            <Button
              onClick={() => openUploadModal("upload")}
              className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white font-semibold rounded-[8px] text-xs flex items-center gap-1.5 h-9 px-4"
            >
              <Upload className="h-4 w-4" /> Save to Local Vault
            </Button>
          )}
        </div>
      </div>

      {/* Local Vault Status & Health Banner */}
      <VaultBanner
        documents={documents}
        onVerifyIntegrity={handleVerifyIntegrity}
        verifying={verifying}
      />

      {/* Completion % Overview by Student */}
      {students.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {students.slice(0, 3).map((s) => (
            <div
              key={s.id}
              className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--ds-text)] truncate">{s.name}</span>
                <span className="text-xs font-bold text-[var(--ds-success)] tabular-nums">
                  {s.documentProgress}%
                </span>
              </div>
              <div className="h-2 rounded-[4px] bg-[var(--ds-bg)] overflow-hidden border border-[var(--ds-border)]">
                <div
                  className="h-full bg-emerald-400 rounded-[4px] transition-all duration-500"
                  style={{ width: `${s.documentProgress}%` }}
                />
              </div>
              <p className="text-[11px] text-[var(--ds-text-secondary)] truncate">
                Target: <strong className="text-[var(--ds-text-secondary)]">{s.destination}</strong>
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
            <input
              placeholder="Search by student, file name, category, or host laptop..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 h-9 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] text-xs text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] outline-none focus:border-[var(--ds-accent)]"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
            <NativeSelect
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full sm:w-auto h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-2.5 sm:px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer truncate"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Categories</option>
              <option value="Passport" className="bg-[var(--ds-bg)]">Passport</option>
              <option value="Academic transcripts" className="bg-[var(--ds-bg)]">Transcripts</option>
              <option value="English test" className="bg-[var(--ds-bg)]">English test</option>
              <option value="Financial documents" className="bg-[var(--ds-bg)]">Financials</option>
              <option value="SOP" className="bg-[var(--ds-bg)]">SOP / LOR</option>
              <option value="Visa documents" className="bg-[var(--ds-bg)]">Visa docs</option>
              <option value="Other" className="bg-[var(--ds-bg)]">Other</option>
            </NativeSelect>

            <NativeSelect
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-2.5 sm:px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer truncate"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Statuses</option>
              <option value="Approved" className="bg-[var(--ds-bg)]">Approved ({approvedCount})</option>
              <option value="Under Review" className="bg-[var(--ds-bg)]">Review ({pendingCount})</option>
              <option value="Requested" className="bg-[var(--ds-bg)]">Requested ({requestedCount})</option>
              <option value="Rejected" className="bg-[var(--ds-bg)]">Rejected ({rejectedCount})</option>
            </NativeSelect>
          </div>
        </div>
      </div>

      {/* Documents Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs md:text-sm min-w-[780px]">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] text-[11px] tracking-wider font-semibold">
                <th className="py-3.5 px-4">Document File</th>
                <th className="py-3.5 px-3">Student Name</th>
                <th className="py-3.5 px-3">Category</th>
                <th className="py-3.5 px-3">Storage Location</th>
                <th className="py-3.5 px-3">Expiry</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border)]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[var(--ds-text-secondary)]">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-[var(--ds-accent)]" />
                    Syncing document vault metadata from Supabase...
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[var(--ds-text-secondary)]">
                    No documents found. Click &ldquo;Save to Local Vault&rdquo; on your laptop or &ldquo;Request Document&rdquo; from any device.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => {
                  const localReadable = canReadDocLocally(doc)
                  return (
                    <tr key={doc.id} className="hover:bg-[var(--ds-bg)] transition-colors">
                      <td className="py-3.5 px-4 min-w-[210px]">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-[4px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-accent)] shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[var(--ds-text)] truncate max-w-[220px]">
                              {doc.fileName}
                            </p>
                            <span className="text-[10px] text-[var(--ds-text-secondary)] tabular-nums">
                              {doc.fileSize} • {doc.uploadDate}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-semibold text-[var(--ds-text)] whitespace-nowrap">
                        {doc.studentName}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-[4px] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] text-xs font-medium border border-[var(--ds-border)]">
                          {doc.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {doc.storageMode === "requested" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)] border border-[var(--ds-border)] text-[11px]">
                            Pending Upload
                          </span>
                        ) : localReadable ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[var(--ds-success-subtle)] text-[var(--ds-success)] border border-[var(--ds-border)] text-[11px]">
                            <HardDrive className="h-3 w-3" /> Ready Locally
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)] text-[11px]">
                            <Lock className="h-3 w-3 text-[var(--ds-warning)]" />
                            {doc.vaultLabel || "Laptop Only"}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap text-[var(--ds-text-secondary)] tabular-nums">
                        {doc.expiryDate || "—"}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <StatusBadge status={doc.status} />
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {doc.storageMode === "requested" && vaultStatus !== "unsupported" ? (
                            <Button
                              size="sm"
                              onClick={() => openUploadModal("upload", doc)}
                              className="h-7 text-xs bg-[var(--ds-accent-subtle)] hover:bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-accent)] rounded-[4px] px-2.5"
                            >
                              <Upload className="h-3 w-3 mr-1" /> Attach File
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleOpenPreview(doc)}
                              className="h-7 text-xs text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] hover:bg-white/5 rounded-[4px] px-2"
                              title={localReadable ? "Preview local file" : "View document details"}
                            >
                              <Eye className="h-3.5 w-3.5 mr-1" />
                              {localReadable ? "Open" : "Info"}
                            </Button>
                          )}

                          {localReadable && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDownloadLocal(doc)}
                              className="h-7 w-7 p-0 text-[var(--ds-accent)] hover:bg-[var(--ds-accent-subtle)] rounded-[4px]"
                              title="Save / Download from Local Vault"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                          )}

                          {doc.status !== "Approved" && doc.storageMode === "local_vault" && (
                            <Button
                              size="sm"
                              onClick={() => handleVerify(doc, "Approved")}
                              className="h-7 text-xs bg-emerald-500 hover:bg-emerald-600 text-white rounded-[4px] px-2.5"
                            >
                              Approve
                            </Button>
                          )}
                          {doc.status !== "Rejected" && doc.storageMode === "local_vault" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleVerify(doc, "Rejected")}
                              className="h-7 text-xs text-[var(--ds-danger)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] rounded-[4px] px-2"
                            >
                              Reject
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteDocument(doc)}
                            className="h-7 w-7 p-0 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] rounded-[4px] transition-colors"
                            title="Delete Document"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload / Request Modal */}
      <Dialog open={showUploadModal} onOpenChange={setShowUploadModal}>
        <DialogContent className="sm:max-w-[500px] bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[var(--ds-text)] rounded-[8px]">
          <DialogHeader>
            <DialogTitle className="text-[var(--ds-text)] font-bold text-base flex items-center gap-2">
              {modalMode === "upload" ? (
                <>
                  <HardDrive className="h-4 w-4 text-[var(--ds-accent)]" />
                  {fulfillingDoc ? "Fulfill Requested Document" : "Save Document to Local Vault"}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 text-[var(--ds-warning)]" /> Request Student Document
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs text-[var(--ds-text-secondary)]">
              {modalMode === "upload"
                ? "The file writes directly to your laptop SSD folder. Only metadata syncs to Supabase."
                : "Creates a checklist item synced across mobile & laptop until the file is saved locally."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleModalSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-[var(--ds-text-secondary)]">Student</Label>
              <NativeSelect
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                required
                className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none"
              >
                {students.length === 0 ? (
                  <option value="">No enrolled students yet</option>
                ) : (
                  students.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[var(--ds-bg)]">
                      {s.name} ({s.destination})
                    </option>
                  ))
                )}
              </NativeSelect>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-[var(--ds-text-secondary)]">Category</Label>
                <NativeSelect
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as StudentDocument["category"])}
                  className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none"
                >
                  <option value="Passport" className="bg-[var(--ds-bg)]">Passport</option>
                  <option value="Academic transcripts" className="bg-[var(--ds-bg)]">Academic transcripts</option>
                  <option value="English test" className="bg-[var(--ds-bg)]">English test</option>
                  <option value="Financial documents" className="bg-[var(--ds-bg)]">Financial documents</option>
                  <option value="SOP" className="bg-[var(--ds-bg)]">SOP / LOR</option>
                  <option value="Visa documents" className="bg-[var(--ds-bg)]">Visa documents</option>
                  <option value="Other" className="bg-[var(--ds-bg)]">Other</option>
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-[var(--ds-text-secondary)]">Expiry Date (Optional)</Label>
                <Input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-[var(--ds-text-secondary)]">Document Title / Label</Label>
              <Input
                placeholder="e.g. HDFC Sponsor Bank Statement 6 Months"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
              />
            </div>

            {modalMode === "upload" && (
              <div className="space-y-1.5">
                <Label className="text-xs text-[var(--ds-text-secondary)]">Select File (Saved Locally on Laptop)</Label>
                <Input
                  type="file"
                  required
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-10 pt-2 file:mr-3 file:rounded-[4px] file:border-0 file:bg-[var(--ds-accent-subtle)] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[var(--ds-accent)]"
                />
                {selectedFile && (
                  <p className="text-[11px] text-[var(--ds-success)] tabular-nums">
                    Selected: {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs text-[var(--ds-text-secondary)]">Internal Notes</Label>
              <Input
                placeholder="Optional compliance notes or instructions"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowUploadModal(false)}
                className="text-xs text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] rounded-[8px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || students.length === 0}
                className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white text-xs font-semibold rounded-[8px]"
              >
                {submitting
                  ? "Saving..."
                  : modalMode === "upload"
                  ? "Save Locally & Sync"
                  : "Create Request"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Preview / Local-Only Metadata Modal */}
      <DocumentPreviewDialog
        doc={previewDoc}
        previewFile={previewFile}
        canAccessLocalFile={previewDoc ? canReadDocLocally(previewDoc) : false}
        onClose={() => {
          setPreviewDoc(null)
          setPreviewFile(null)
        }}
        onDownloadLocal={
          previewDoc ? () => handleDownloadLocal(previewDoc, previewFile) : undefined
        }
      />
    </div>
  )
}
