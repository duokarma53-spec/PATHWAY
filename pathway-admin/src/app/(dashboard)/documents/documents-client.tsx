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
import { EmptyState } from "@/components/ui/empty-state"
import {
  ClearFiltersButton,
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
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
import { Modal } from "@/components/ui/modal"
import { DatePicker } from "@/components/ui/date-picker"
import { Textarea } from "@/components/ui/input"
import { formatIstDate } from "@/lib/date-time"
import { Label } from "@/components/ui/label"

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
      encodeURI("data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n"))
    )
    link.setAttribute("download", `pathway_documents_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exported ${filteredDocs.length} document records`)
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

  const pendingActionCount = pendingCount + requestedCount + rejectedCount

  return (
    <div className={embedded ? "flex flex-col gap-6 min-w-0" : "flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0"}>
      {/* Header */}
      {!embedded ? (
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
              className="border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text)] rounded-[4px] text-xs h-9 px-3.5"
            >
              <FilePlus2 className="h-4 w-4 mr-1.5 text-[var(--ds-warning)]" /> Request Document
            </Button>
            {vaultStatus !== "unsupported" && (
              <Button
                onClick={() => openUploadModal("upload")}
                className="text-xs font-semibold rounded-[4px] flex items-center gap-1.5 h-9 px-4"
              >
                <Upload className="h-4 w-4" /> Save to Local Vault
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => openUploadModal("request")}
            className="rounded-[4px]"
          >
            <FilePlus2 className="h-4 w-4 mr-1.5 text-[var(--ds-warning)]" /> Request Document
          </Button>
          {vaultStatus !== "unsupported" && (
            <Button
              size="sm"
              onClick={() => openUploadModal("upload")}
              className="rounded-[4px] flex items-center gap-1.5"
            >
              <Upload className="h-4 w-4" /> Save to Local Vault
            </Button>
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
              aria-label="Filter documents by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Categories</option>
              <option value="Passport">Passport</option>
              <option value="Academic transcripts">Transcripts</option>
              <option value="English test">English test</option>
              <option value="Financial documents">Financials</option>
              <option value="SOP">SOP / LOR</option>
              <option value="Visa documents">Visa docs</option>
              <option value="Other">Other</option>
            </NativeSelect>

            <NativeSelect
              aria-label="Filter documents by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING_DOCS">Pending Documents ({pendingActionCount})</option>
              <option value="Approved">Approved ({approvedCount})</option>
              <option value="Under Review">Review ({pendingCount})</option>
              <option value="Requested">Requested ({requestedCount})</option>
              <option value="Rejected">Rejected ({rejectedCount})</option>
            </NativeSelect>

            <ClearFiltersButton visible={hasActiveFilters} onClear={clearFilters} />

            <Button type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
              <Download className="h-4 w-4 mr-1.5" /> Export CSV
            </Button>
          </div>
        </div>
      </div>

      {/* Documents Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-[14px] min-w-[780px] tabular-nums">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)]">
                <SortableHead
                  label="Document File"
                  active={sort.key === "fileName"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "fileName"))}
                  className="pl-4"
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
                <th className="py-3 px-3 text-[12px] font-semibold text-[var(--ds-text-secondary)]">Storage Location</th>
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
                <th className="py-3 px-4 text-right text-[12px] font-semibold text-[var(--ds-text-secondary)]">Actions</th>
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
              ) : documents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6">
                    <EmptyState
                      icon={FileText}
                      title="No documents recorded yet"
                      description="Save a document locally or request a document from a student profile."
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6">
                    <EmptyState
                      icon={Search}
                      title="No documents match your filters"
                      description="Clear your active filters or search query to view all documents."
                      actionLabel="Clear filters"
                      onAction={clearFilters}
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : (
                pagedDocs.map((doc) => {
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
                        {doc.expiryDate ? formatIstDate(doc.expiryDate) : "—"}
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

        <ListPagination
          page={page}
          pageSize={DOC_PAGE_SIZE}
          totalItems={filteredDocs.length}
          onPageChange={setPage}
        />
      </div>

      <Modal
        open={showUploadModal}
        onOpenChange={(open) => {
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
            ? "The file writes directly to your laptop folder. Metadata syncs to Supabase."
            : "Creates a checklist item synced across devices until the file is saved locally."
        }
        dirty={docDirty}
        className="sm:max-w-[500px]"
      >
        <form
          noValidate
          onSubmit={(e) => {
            const nextErrors: Record<string, string> = {}
            if (!selectedStudentId) nextErrors.student = "Please select a student."
            if (modalMode === "upload" && !selectedFile) nextErrors.file = "Please choose a file."
            if (Object.keys(nextErrors).length > 0) {
              e.preventDefault()
              setDocErrors(nextErrors)
              return
            }
            setDocErrors({})
            setDocDirty(false)
            handleModalSubmit(e)
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="doc-student">Student *</Label>
            <NativeSelect
              id="doc-student"
              value={selectedStudentId}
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
            </NativeSelect>
            {docErrors.student && (
              <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                {docErrors.student}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="doc-cat">Category</Label>
              <NativeSelect
                id="doc-cat"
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
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc-expiry">Expiry date (Optional)</Label>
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

          <div className="space-y-1.5">
            <Label htmlFor="doc-title">Document title / label</Label>
            <Input
              id="doc-title"
              placeholder="e.g. HDFC Sponsor Bank Statement 6 Months"
              value={docTitle}
              onChange={(e) => {
                setDocTitle(e.target.value)
                setDocDirty(true)
              }}
            />
          </div>

          {modalMode === "upload" && (
            <div className="space-y-1.5">
              <Label htmlFor="doc-file">File (Saved locally on laptop) *</Label>
              <Input
                id="doc-file"
                type="file"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] || null)
                  setDocDirty(true)
                  setDocErrors((prev) => {
                    const next = { ...prev }
                    delete next.file
                    return next
                  })
                }}
                className="h-10 pt-2 file:mr-3 file:rounded-[4px] file:border-0 file:bg-[var(--ds-accent-subtle)] file:px-2.5 file:py-1 file:text-[12px] file:font-medium file:text-[var(--ds-accent)]"
              />
              {selectedFile && (
                <p className="text-[12px] text-[var(--ds-success)] tabular-nums">
                  Selected: {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                </p>
              )}
              {docErrors.file && (
                <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                  {docErrors.file}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="doc-notes">Notes</Label>
            <Textarea
              id="doc-notes"
              rows={3}
              placeholder="Optional compliance notes or instructions"
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value)
                setDocDirty(true)
              }}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (docDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setDocDirty(false)
                setShowUploadModal(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Saving..."
                : modalMode === "upload"
                ? "Save Locally & Sync"
                : "Create Request"}
            </Button>
          </div>
        </form>
      </Modal>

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
