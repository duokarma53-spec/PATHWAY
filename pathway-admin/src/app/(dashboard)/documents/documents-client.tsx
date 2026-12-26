"use client"

import * as React from "react"
import {
  Download,
  Eye,
  FilePlus2,
  FileText,
  HardDrive,
  Lock,
  Search,
  Trash2,
  Upload,
} from "lucide-react"
import type { StudentDocument } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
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
import { DatePicker } from "@/components/ui/date-picker"
import {
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import { formatIstDate } from "@/lib/date-time"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwSkeleton,
  PwStatusBadge,
  PwTableSkeleton,
  PwTextarea,
  pwToast,
} from "@/components/design-system"

interface StudentSummary {
  id: string
  name: string
  destination: string
  documentProgress: number
}

type DocSortKey = "fileName" | "studentName" | "category" | "expiryDate" | "status"
const DOC_PAGE_SIZE = 15

export function DocumentsClientView({
  embedded = false,
  defaultStatus = "ALL",
}: {
  embedded?: boolean
  defaultStatus?: string
}) {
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
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [search, setSearch] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState("ALL")
  const [statusFilter, setStatusFilter] = React.useState(defaultStatus)
  const [sort, setSort] = React.useState<SortState<DocSortKey>>({
    key: "fileName",
    direction: "asc",
  })
  const [page, setPage] = React.useState(1)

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
  const [docErrors, setDocErrors] = React.useState<Record<string, string>>({})
  const [docDirty, setDocDirty] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)

  // Preview modal state
  const [previewDoc, setPreviewDoc] = React.useState<StudentDocument | null>(null)
  const [previewFile, setPreviewFile] = React.useState<File | null>(null)
  const [verifying, setVerifying] = React.useState(false)

  const fetchAll = React.useCallback(async () => {
    setFetchError(null)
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

      if (docsRes.error || studentsRes.error) {
        const errObj = docsRes.error || studentsRes.error
        setFetchError(toFriendlyErrorMessage(errObj, "Unable to load documents right now."))
        return
      }

      if (docsRes.data) {
        setDocuments(docsRes.data.map(mapDbDocumentToUi))
      }

      if (studentsRes.data) {
        const mappedStudents: StudentSummary[] = studentsRes.data.map((s) => ({
          id: s.id,
          name: `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student",
          destination: s.target_country || "Not set",
          documentProgress: Number(s.document_progress || 0),
        }))
        setStudents(mappedStudents)
        setSelectedStudentId((curr) => curr || mappedStudents[0]?.id || "")
      }
    } catch (err) {
      setFetchError(toFriendlyErrorMessage(err, "Unable to load documents right now."))
    } finally {
      setLoading(false)
    }
  }, [])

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

  React.useEffect(() => {
    setPage(1)
  }, [search, categoryFilter, statusFilter, sort])

  const hasActiveFilters = search !== "" || categoryFilter !== "ALL" || statusFilter !== "ALL"
  const clearFilters = () => {
    setSearch("")
    setCategoryFilter("ALL")
    setStatusFilter("ALL")
  }

  const filteredDocs = React.useMemo(() => {
    const q = search.toLowerCase().trim()
    const list = documents.filter((d) => {
      const matchSearch =
        q === "" ||
        d.fileName.toLowerCase().includes(q) ||
        d.studentName.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        (d.vaultLabel || "").toLowerCase().includes(q)

      const matchCategory = categoryFilter === "ALL" || d.category === categoryFilter
      const matchStatus =
        statusFilter === "ALL" ||
        (statusFilter === "PENDING_DOCS"
          ? d.status === "Requested" || d.status === "Under Review" || d.status === "Rejected"
          : d.status === statusFilter)

      return matchSearch && matchCategory && matchStatus
    })

    const mult = sort.direction === "asc" ? 1 : -1
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "fileName":
          return a.fileName.localeCompare(b.fileName) * mult
        case "studentName":
          return a.studentName.localeCompare(b.studentName) * mult
        case "category":
          return a.category.localeCompare(b.category) * mult
        case "expiryDate":
          return (a.expiryDate || "").localeCompare(b.expiryDate || "") * mult
        case "status":
          return a.status.localeCompare(b.status) * mult
        default:
          return 0
      }
    })
  }, [documents, search, categoryFilter, statusFilter, sort])

  const pagedDocs = React.useMemo(() => {
    const start = (page - 1) * DOC_PAGE_SIZE
    return filteredDocs.slice(start, start + DOC_PAGE_SIZE)
  }, [filteredDocs, page])

  const handleExportCSV = () => {
    const headers = ["Document", "Student", "Category", "Storage", "Expiry", "Status"]
    const rows = filteredDocs.map((d) => [
      `"${d.fileName}"`,
      `"${d.studentName}"`,
      `"${d.category}"`,
      d.storageMode,
      d.expiryDate || "",
      d.status,
    ])
    const link = document.createElement("a")
    link.setAttribute(
      "href",
      encodeURI(
        "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
      )
    )
    link.setAttribute("download", `pathway_documents_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    pwToast.success(`Exported ${filteredDocs.length} document records`)
  }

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
      pwToast.error(`Stored locally on ${doc.vaultLabel || "the host laptop"}`)
      return
    }
    const file = existingFile || (await readDocumentFromVault(doc.localRelativePath))
    if (!file) {
      pwToast.error("File not found in the linked laptop folder")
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
      pwToast.error("Failed to update verification status", error.message)
      fetchAll()
      return
    }

    await recalculateStudentDocumentProgress(doc.studentId)
    await logDocumentAudit(`document_${statusDb}`, doc.id, profile.name, {
      fileName: doc.fileName,
      studentName: doc.studentName,
    })
    pwToast.success(`Document marked as ${nextStatus}`)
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
    pwToast.success(`Document "${doc.fileName}" removed`)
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
    setDocErrors({})
    setDocDirty(false)
    setShowUploadModal(true)
  }

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!selectedStudentId) nextErrors.student = "Please select a student."
    if (modalMode === "upload" && !selectedFile) nextErrors.file = "Please choose a file."
    if (Object.keys(nextErrors).length > 0) {
      setDocErrors(nextErrors)
      return
    }
    setDocErrors({})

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
        pwToast.success("Document request added to student checklist")
        setDocDirty(false)
        setShowUploadModal(false)
        fetchAll()
        return
      }

      if (!selectedFile) return

      if (vaultStatus === "unlinked") {
        const linked = await linkVault("Office Laptop Vault")
        if (!linked) return
      } else if (vaultStatus === "locked") {
        const unlocked = await unlockVault()
        if (!unlocked) return
      } else if (vaultStatus === "unsupported") {
        pwToast.error(
          "Raw files can only be uploaded from desktop Chrome or Edge. Use Request Document on mobile."
        )
        return
      }

      const targetStudent = students.find((s) => s.id === selectedStudentId)
      const result = await saveDocumentToVault({
        docId: fulfillingDoc?.id,
        studentId: selectedStudentId,
        studentName: targetStudent?.name,
        documentType: docTitle.trim() || docCategory,
        category: categoryDb,
        file: selectedFile,
        expiryDate: expiryDate || null,
        notes: notes || null,
      })

      if (!result.success) {
        pwToast.error(result.error || "Failed to save file locally")
        return
      }

      const savedFileRef = selectedFile
      await recalculateStudentDocumentProgress(selectedStudentId)
      await logDocumentAudit("document_uploaded_local", result.docId, profile.name, {
        fileName: savedFileRef.name,
        category: docCategory,
        sha256: result.sha256.slice(0, 12),
      })

      if (result.queuedOffline) {
        pwToast.warning(`Saved to ${result.relativePath} — details will sync once online`)
      } else {
        pwToast.success(`Saved to ${result.relativePath}`)
      }

      setDocDirty(false)
      setShowUploadModal(false)
      setFulfillingDoc(null)
      setSelectedFile(null)
      fetchAll()

      // Immediately open preview so the saved document is directly accessible without manual hunting
      setPreviewDoc({
        id: result.docId,
        studentId: selectedStudentId,
        studentName: targetStudent?.name || "Student",
        documentType: docTitle.trim() || docCategory,
        category: docCategory,
        categoryDb,
        fileName: savedFileRef.name,
        fileSizeKb: Math.max(1, Math.round(savedFileRef.size / 1024)),
        fileSize: `${Math.max(1, Math.round(savedFileRef.size / 1024))} KB`,
        mimeType: savedFileRef.type || "application/octet-stream",
        storageMode: "local_vault",
        vaultId: vaultMeta?.vaultId || null,
        vaultLabel: result.relativePath,
        localRelativePath: result.relativePath,
        fileHashSha256: result.sha256,
        pendingLocalDelete: false,
        uploadDate: new Date().toISOString().split("T")[0],
        expiryDate: expiryDate || undefined,
        status: "Under Review",
        statusDb: "under_review",
        verified: false,
        notes: notes || undefined,
      })
      setPreviewFile(savedFileRef)
    } catch (err: unknown) {
      pwToast.error(toFriendlyErrorMessage(err, "Document operation failed. Please try again."))
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyIntegrity = async () => {
    if (vaultStatus !== "unlocked" || !vaultMeta) return
    setVerifying(true)
    try {
      const myDocs = documents.filter(
        (d) =>
          d.storageMode === "local_vault" &&
          d.vaultId === vaultMeta.vaultId &&
          d.localRelativePath
      )
      let present = 0
      let missing = 0
      for (const d of myDocs) {
        const file = d.localRelativePath ? await readDocumentFromVault(d.localRelativePath) : null
        if (file) present += 1
        else missing += 1
      }
      if (missing === 0) {
        pwToast.success(`Verified ${present} local documents — all files intact on disk`)
      } else {
        pwToast.warning(`Verified ${present} files intact, ${missing} missing from disk`)
      }
    } finally {
      setVerifying(false)
    }
  }

  const approvedCount = documents.filter((d) => d.status === "Approved").length
  const pendingCount = documents.filter((d) => d.status === "Under Review").length
  const requestedCount = documents.filter((d) => d.status === "Requested").length
  const rejectedCount = documents.filter((d) => d.status === "Rejected").length
  const pendingActionCount = pendingCount + requestedCount + rejectedCount

  return (
    <div
      className={
        embedded
          ? "flex flex-col gap-5 min-w-0"
          : "flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0"
      }
    >
      {/* Header */}
      {!embedded ? (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
              Document Vault &amp; Verification
            </h1>
            <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
              Student files stay on your Laptop Local Vault while verification metadata syncs across devices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PwButton variant="secondary" size="sm" onClick={() => openUploadModal("request")}>
              <FilePlus2 className="h-4 w-4 text-[var(--pw-warning)]" /> Request Document
            </PwButton>
            {vaultStatus !== "unsupported" && (
              <PwButton variant="primary" size="sm" onClick={() => openUploadModal("upload")}>
                <Upload className="h-4 w-4" /> Save to Local Vault
              </PwButton>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <PwButton variant="secondary" size="sm" onClick={() => openUploadModal("request")}>
            <FilePlus2 className="h-4 w-4 text-[var(--pw-warning)]" /> Request Document
          </PwButton>
          {vaultStatus !== "unsupported" && (
            <PwButton variant="primary" size="sm" onClick={() => openUploadModal("upload")}>
              <Upload className="h-4 w-4" /> Save to Local Vault
            </PwButton>
          )}
        </div>
      )}

      {/* Local Vault Status & Health Banner */}
      <VaultBanner
        documents={documents}
        onVerifyIntegrity={handleVerifyIntegrity}
        verifying={verifying}
      />

      {/* Completion % Overview by Student */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <PwSkeleton className="h-24 rounded-[18px]" />
          <PwSkeleton className="h-24 rounded-[18px]" />
          <PwSkeleton className="h-24 rounded-[18px]" />
        </div>
      ) : (
        students.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {students.slice(0, 3).map((s) => (
              <div
                key={s.id}
                className="glass-card glass-card-interactive p-4"
              >
                <div className="relative z-[3] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#33312E] truncate">
                    {s.name}
                  </span>
                  <span className="text-[13px] font-bold text-[#B45D14] tabular-nums">
                    {s.documentProgress}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#8F8270]/18 overflow-hidden">
                  <div
                    className="h-full bg-[#59AD58] rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, s.documentProgress))}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#77736C] truncate">
                  Target: <strong className="text-[#33312E]">{s.destination}</strong>
                </p>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Filter Toolbar */}
      <div className="glass-panel p-4">
        <div className="relative z-[3] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              aria-label="Search documents"
              placeholder="Search by student, file name, category, or host laptop..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <div className="w-full sm:w-44">
              <PwSelect
                aria-label="Filter documents by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="ALL">All Categories</option>
                <option value="Passport">Passport</option>
                <option value="Academic transcripts">Transcripts</option>
                <option value="English test">English test</option>
                <option value="Financial documents">Financials</option>
                <option value="SOP">SOP / LOR</option>
                <option value="Visa documents">Visa docs</option>
                <option value="Other">Other</option>
              </PwSelect>
            </div>

            <div className="w-full sm:w-52">
              <PwSelect
                aria-label="Filter documents by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING_DOCS">Pending Documents ({pendingActionCount})</option>
                <option value="Approved">Approved ({approvedCount})</option>
                <option value="Under Review">Review ({pendingCount})</option>
                <option value="Requested">Requested ({requestedCount})</option>
                <option value="Rejected">Rejected ({rejectedCount})</option>
              </PwSelect>
            </div>

            {hasActiveFilters && (
              <PwButton type="button" variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </PwButton>
            )}

            <PwButton type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
              <Download className="h-4 w-4" /> Export CSV
            </PwButton>
          </div>
        </div>
      </div>

      {/* Table / States */}
      {loading ? (
        <PwTableSkeleton rows={6} columns={6} />
      ) : fetchError ? (
        <PwErrorState title="Could not load documents" message={fetchError} onRetry={fetchAll} />
      ) : documents.length === 0 ? (
        <PwEmptyState
          icon={FileText}
          title="No documents recorded yet"
          description="Save a document locally or request a document from a student profile."
          actionLabel="Request Document"
          onAction={() => openUploadModal("request")}
        />
      ) : filteredDocs.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title="No documents match your filters"
          description="Clear your active filters or search query to view documents."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <div className="gymos-table overflow-hidden">
          <div className="relative z-[3]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px] min-w-[780px] tabular-nums">
              <thead>
                <tr className="border-b border-[#8F8270]/20 text-[#77736C]">
                  <SortableHead
                    label="Document File"
                    active={sort.key === "fileName"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "fileName"))}
                    className="pl-5"
                  />
                  <SortableHead
                    label="Student Name"
                    active={sort.key === "studentName"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "studentName"))}
                  />
                  <SortableHead
                    label="Category"
                    active={sort.key === "category"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "category"))}
                  />
                  <th className="py-3 px-3 text-[12px] font-semibold text-[var(--pw-ink-muted)]">
                    Storage Location
                  </th>
                  <SortableHead
                    label="Expiry"
                    active={sort.key === "expiryDate"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "expiryDate"))}
                  />
                  <SortableHead
                    label="Status"
                    active={sort.key === "status"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "status"))}
                  />
                  <th className="py-3 px-5 text-right text-[12px] font-semibold text-[var(--pw-ink-muted)]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#8F8270]/15">
                {pagedDocs.map((doc) => {
                  const localReadable = canReadDocLocally(doc)
                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-white/45 transition-colors"
                    >
                      <td className="py-3.5 px-5 min-w-[210px]">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-[12px] bg-[var(--pw-orange-soft)] border border-[var(--pw-border)] flex items-center justify-center text-[var(--pw-orange-text)] shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--pw-ink)] truncate max-w-[220px]">
                              {doc.fileName}
                            </p>
                            <span className="text-[11px] text-[var(--pw-ink-muted)] tabular-nums">
                              {doc.fileSize} • {doc.uploadDate}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-medium text-[var(--pw-ink)] whitespace-nowrap">
                        {doc.studentName}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-[var(--pw-surface-subtle)] text-[var(--pw-ink-secondary)] text-[12px] font-medium border border-[var(--pw-border)]">
                          {doc.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {doc.storageMode === "requested" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--pw-warning-soft)] text-[var(--pw-warning)] border border-[var(--pw-border)] text-[11px] font-medium">
                            Pending Upload
                          </span>
                        ) : localReadable ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--pw-success-soft)] text-[var(--pw-success)] border border-[var(--pw-border)] text-[11px] font-medium">
                            <HardDrive className="h-3 w-3" /> Ready Locally
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--pw-surface-subtle)] text-[var(--pw-ink-secondary)] border border-[var(--pw-border)] text-[11px] font-medium">
                            <Lock className="h-3 w-3 text-[var(--pw-warning)]" />
                            {doc.vaultLabel || "Laptop Only"}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap text-[12px] text-[var(--pw-ink-secondary)]">
                        {doc.expiryDate ? formatIstDate(doc.expiryDate) : "—"}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <PwStatusBadge status={doc.status} />
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {doc.storageMode === "requested" && vaultStatus !== "unsupported" ? (
                            <PwButton
                              size="sm"
                              variant="secondary"
                              onClick={() => openUploadModal("upload", doc)}
                            >
                              <Upload className="h-3.5 w-3.5" /> Attach File
                            </PwButton>
                          ) : (
                            <PwButton
                              size="sm"
                              variant="ghost"
                              onClick={() => handleOpenPreview(doc)}
                              title={localReadable ? "Preview local file" : "View document details"}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              {localReadable ? "Open" : "Info"}
                            </PwButton>
                          )}

                          {localReadable && (
                            <PwButton
                              size="icon"
                              variant="ghost"
                              onClick={() => handleDownloadLocal(doc)}
                              title="Save / Download from Local Vault"
                              aria-label={`Download ${doc.fileName}`}
                            >
                              <Download className="h-4 w-4" />
                            </PwButton>
                          )}

                          {doc.status !== "Approved" && doc.storageMode === "local_vault" && (
                            <PwButton
                              size="sm"
                              variant="primary"
                              onClick={() => handleVerify(doc, "Approved")}
                            >
                              Approve
                            </PwButton>
                          )}
                          {doc.status !== "Rejected" && doc.storageMode === "local_vault" && (
                            <PwButton
                              size="sm"
                              variant="ghost"
                              onClick={() => handleVerify(doc, "Rejected")}
                              className="text-[var(--pw-danger)]"
                            >
                              Reject
                            </PwButton>
                          )}
                          <PwButton
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteDocument(doc)}
                            title="Delete Document"
                            aria-label={`Delete ${doc.fileName}`}
                          >
                            <Trash2 className="h-4 w-4 text-[var(--pw-danger)]" />
                          </PwButton>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <ListPagination
            page={page}
            pageSize={DOC_PAGE_SIZE}
            totalItems={filteredDocs.length}
            onPageChange={setPage}
          />
          </div>
        </div>
      )}

      {/* Upload / Request Modal */}
      <PwModal
        open={showUploadModal}
        onOpenChange={(open) => {
          if (!open && docDirty && !window.confirm("You have unsaved changes. Discard them?")) {
            return
          }
          setShowUploadModal(open)
          if (!open) {
            setDocErrors({})
            setDocDirty(false)
          }
        }}
        title={
          modalMode === "upload"
            ? fulfillingDoc
              ? "Fulfill Requested Document"
              : "Save Document to Local Vault"
            : "Request Student Document"
        }
        description={
          modalMode === "upload"
            ? "The file saves directly into the student's folder on your computer."
            : "Creates a checklist item synced across devices until the file is saved locally."
        }
        size="md"
      >
        <form noValidate onSubmit={handleModalSubmit} className="space-y-4">
          <PwSelect
            label="Student *"
            value={selectedStudentId}
            error={docErrors.student}
            onChange={(e) => {
              setSelectedStudentId(e.target.value)
              setDocDirty(true)
              setDocErrors((prev) => {
                const next = { ...prev }
                delete next.student
                return next
              })
            }}
          >
            {students.length === 0 ? (
              <option value="">No enrolled students yet</option>
            ) : (
              students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.destination})
                </option>
              ))
            )}
          </PwSelect>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwSelect
              label="Category"
              value={docCategory}
              onChange={(e) => {
                setDocCategory(e.target.value as StudentDocument["category"])
                setDocDirty(true)
              }}
            >
              <option value="Passport">Passport</option>
              <option value="Academic transcripts">Academic transcripts</option>
              <option value="English test">English test</option>
              <option value="Financial documents">Financial documents</option>
              <option value="SOP">SOP / LOR</option>
              <option value="Visa documents">Visa documents</option>
              <option value="Other">Other</option>
            </PwSelect>

            <div className="space-y-1.5">
              <label
                htmlFor="doc-expiry"
                className="block text-[13px] font-medium text-[var(--pw-ink)]"
              >
                Expiry date (Optional)
              </label>
              <DatePicker
                id="doc-expiry"
                value={expiryDate}
                onChange={(v) => {
                  setExpiryDate(v)
                  setDocDirty(true)
                }}
              />
            </div>
          </div>

          <PwInput
            label="Document title / label"
            placeholder="e.g. HDFC Sponsor Bank Statement 6 Months"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value)
              setDocDirty(true)
            }}
          />

          {modalMode === "upload" && (
            <div className="space-y-1">
              <PwInput
                label="File (Saved locally on laptop) *"
                type="file"
                error={docErrors.file}
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] || null)
                  setDocDirty(true)
                  setDocErrors((prev) => {
                    const next = { ...prev }
                    delete next.file
                    return next
                  })
                }}
              />
              {selectedFile && (
                <p className="text-[12px] text-[var(--pw-success)] tabular-nums">
                  Selected: {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                </p>
              )}
            </div>
          )}

          <PwTextarea
            label="Notes"
            rows={3}
            placeholder="Optional compliance notes or instructions"
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value)
              setDocDirty(true)
            }}
          />

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => {
                if (docDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setDocDirty(false)
                setShowUploadModal(false)
              }}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" loading={submitting}>
              {submitting
                ? "Saving..."
                : modalMode === "upload"
                ? "Save Locally & Sync"
                : "Create Request"}
            </PwButton>
          </div>
        </form>
      </PwModal>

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
