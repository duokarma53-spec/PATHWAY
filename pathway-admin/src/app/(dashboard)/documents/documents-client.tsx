"use client"

import * as React from "react"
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
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[#F8F5F1]">
              Document Vault &amp; Verification
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-orange-500/15 text-[#FF8A35] text-xs font-bold border border-orange-500/30">
              {documents.length} Records Synced
            </span>
          </div>
          <p className="text-xs md:text-sm text-[#BDB0A4] mt-1">
            Heavy student files live on your Laptop Local Vault; metadata &amp; verification sync across devices via Supabase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => openUploadModal("request")}
            className="border-white/10 bg-[#1D1510] text-[#F8F5F1] hover:bg-white/5 rounded-xl text-xs h-9 px-3.5"
          >
            <FilePlus2 className="h-4 w-4 mr-1.5 text-amber-400" /> Request Document
          </Button>
          {vaultStatus !== "unsupported" && (
            <Button
              onClick={() => openUploadModal("upload")}
              className="bg-gradient-to-r from-[#FF6B00] to-[#FF8A35] text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-orange-950/40 h-9 px-4"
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
              className="rounded-2xl border border-white/[0.08] bg-[#15100D]/85 p-4 space-y-2 backdrop-blur-md shadow-lg"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#F8F5F1] truncate">{s.name}</span>
                <span className="text-xs font-bold text-emerald-400 font-mono">
                  {s.documentProgress}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#1D1510] overflow-hidden border border-white/[0.08]">
                <div
                  className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${s.documentProgress}%` }}
                />
              </div>
              <p className="text-[11px] text-[#897B70] truncate">
                Target: <strong className="text-[#BDB0A4]">{s.destination}</strong>
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#15100D]/85 p-3.5 sm:p-4 backdrop-blur-md shadow-xl">
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#897B70]" />
            <input
              placeholder="Search by student, file name, category, or host laptop..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 h-9 rounded-xl bg-[#1D1510] border border-white/[0.08] text-xs text-[#F8F5F1] placeholder:text-[#897B70] outline-none focus:border-orange-500/50"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full sm:w-auto h-9 rounded-xl border border-white/[0.08] bg-[#1D1510] px-2.5 sm:px-3 text-xs text-[#F8F5F1] font-medium outline-none cursor-pointer truncate"
            >
              <option value="ALL" className="bg-[#1D1510]">All Categories</option>
              <option value="Passport" className="bg-[#1D1510]">Passport</option>
              <option value="Academic transcripts" className="bg-[#1D1510]">Transcripts</option>
              <option value="English test" className="bg-[#1D1510]">English test</option>
              <option value="Financial documents" className="bg-[#1D1510]">Financials</option>
              <option value="SOP" className="bg-[#1D1510]">SOP / LOR</option>
              <option value="Visa documents" className="bg-[#1D1510]">Visa docs</option>
              <option value="Other" className="bg-[#1D1510]">Other</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto h-9 rounded-xl border border-white/[0.08] bg-[#1D1510] px-2.5 sm:px-3 text-xs text-[#F8F5F1] font-medium outline-none cursor-pointer truncate"
            >
              <option value="ALL" className="bg-[#1D1510]">All Statuses</option>
              <option value="Approved" className="bg-[#1D1510]">Approved ({approvedCount})</option>
              <option value="Under Review" className="bg-[#1D1510]">Review ({pendingCount})</option>
              <option value="Requested" className="bg-[#1D1510]">Requested ({requestedCount})</option>
              <option value="Rejected" className="bg-[#1D1510]">Rejected ({rejectedCount})</option>
            </select>
          </div>
        </div>
      </div>

      {/* Documents Table */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#15100D]/85 backdrop-blur-md shadow-xl overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs md:text-sm min-w-[780px]">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#18120D] text-[#897B70] uppercase text-[11px] tracking-wider font-semibold">
                <th className="py-3.5 px-4">Document File</th>
                <th className="py-3.5 px-3">Student Name</th>
                <th className="py-3.5 px-3">Category</th>
                <th className="py-3.5 px-3">Storage Location</th>
                <th className="py-3.5 px-3">Expiry</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#897B70]">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-[#FF8A35]" />
                    Syncing document vault metadata from Supabase...
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#897B70]">
                    No documents found. Click &ldquo;Save to Local Vault&rdquo; on your laptop or &ldquo;Request Document&rdquo; from any device.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => {
                  const localReadable = canReadDocLocally(doc)
                  return (
                    <tr key={doc.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 min-w-[210px]">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[#F8F5F1] truncate max-w-[220px]">
                              {doc.fileName}
                            </p>
                            <span className="text-[10px] text-[#897B70] font-mono">
                              {doc.fileSize} • {doc.uploadDate}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-semibold text-[#F8F5F1] whitespace-nowrap">
                        {doc.studentName}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-md bg-[#1D1510] text-[#BDB0A4] text-xs font-medium border border-white/[0.08]">
                          {doc.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {doc.storageMode === "requested" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[11px]">
                            Pending Upload
                          </span>
                        ) : localReadable ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 text-[11px]">
                            <HardDrive className="h-3 w-3" /> Ready Locally
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.04] text-[#BDB0A4] border border-white/10 text-[11px]">
                            <Lock className="h-3 w-3 text-amber-400" />
                            {doc.vaultLabel || "Laptop Only"}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap text-[#897B70] font-mono">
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
                              className="h-7 text-xs bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/30 rounded-lg px-2.5"
                            >
                              <Upload className="h-3 w-3 mr-1" /> Attach File
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleOpenPreview(doc)}
                              className="h-7 text-xs text-[#BDB0A4] hover:text-[#F8F5F1] hover:bg-white/5 rounded-lg px-2"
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
                              className="h-7 w-7 p-0 text-sky-400 hover:bg-sky-500/10 rounded-lg"
                              title="Save / Download from Local Vault"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                          )}

                          {doc.status !== "Approved" && doc.storageMode === "local_vault" && (
                            <Button
                              size="sm"
                              onClick={() => handleVerify(doc, "Approved")}
                              className="h-7 text-xs bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg px-2.5 shadow-sm"
                            >
                              Approve
                            </Button>
                          )}
                          {doc.status !== "Rejected" && doc.storageMode === "local_vault" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleVerify(doc, "Rejected")}
                              className="h-7 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg px-2"
                            >
                              Reject
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteDocument(doc)}
                            className="h-7 w-7 p-0 text-[#897B70] hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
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
        <DialogContent className="sm:max-w-[500px] bg-[#15100D] border border-white/[0.12] text-[#F8F5F1] shadow-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-[#F8F5F1] font-bold text-base flex items-center gap-2">
              {modalMode === "upload" ? (
                <>
                  <HardDrive className="h-4 w-4 text-[#FF6B00]" />
                  {fulfillingDoc ? "Fulfill Requested Document" : "Save Document to Local Vault"}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 text-amber-400" /> Request Student Document
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#897B70]">
              {modalMode === "upload"
                ? "The file writes directly to your laptop SSD folder. Only metadata syncs to Supabase."
                : "Creates a checklist item synced across mobile & laptop until the file is saved locally."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleModalSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-[#BDB0A4]">Student</Label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                required
                className="w-full h-9 rounded-xl border border-white/[0.1] bg-[#1D1510] px-3 text-xs text-[#F8F5F1] font-medium outline-none"
              >
                {students.length === 0 ? (
                  <option value="">No enrolled students yet</option>
                ) : (
                  students.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[#1D1510]">
                      {s.name} ({s.destination})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-[#BDB0A4]">Category</Label>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as StudentDocument["category"])}
                  className="w-full h-9 rounded-xl border border-white/[0.1] bg-[#1D1510] px-3 text-xs text-[#F8F5F1] font-medium outline-none"
                >
                  <option value="Passport" className="bg-[#1D1510]">Passport</option>
                  <option value="Academic transcripts" className="bg-[#1D1510]">Academic transcripts</option>
                  <option value="English test" className="bg-[#1D1510]">English test</option>
                  <option value="Financial documents" className="bg-[#1D1510]">Financial documents</option>
                  <option value="SOP" className="bg-[#1D1510]">SOP / LOR</option>
                  <option value="Visa documents" className="bg-[#1D1510]">Visa documents</option>
                  <option value="Other" className="bg-[#1D1510]">Other</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-[#BDB0A4]">Expiry Date (Optional)</Label>
                <Input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="bg-[#1D1510] border-white/[0.1] text-xs text-[#F8F5F1] rounded-xl h-9"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-[#BDB0A4]">Document Title / Label</Label>
              <Input
                placeholder="e.g. HDFC Sponsor Bank Statement 6 Months"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="bg-[#1D1510] border-white/[0.1] text-xs text-[#F8F5F1] rounded-xl h-9"
              />
            </div>

            {modalMode === "upload" && (
              <div className="space-y-1.5">
                <Label className="text-xs text-[#BDB0A4]">Select File (Saved Locally on Laptop)</Label>
                <Input
                  type="file"
                  required
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="bg-[#1D1510] border-white/[0.1] text-xs text-[#F8F5F1] rounded-xl h-10 pt-2 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-500/20 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-orange-300"
                />
                {selectedFile && (
                  <p className="text-[11px] text-emerald-400 font-mono">
                    Selected: {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs text-[#BDB0A4]">Internal Notes</Label>
              <Input
                placeholder="Optional compliance notes or instructions"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="bg-[#1D1510] border-white/[0.1] text-xs text-[#F8F5F1] rounded-xl h-9"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowUploadModal(false)}
                className="text-xs text-[#897B70] hover:text-[#F8F5F1] rounded-xl"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || students.length === 0}
                className="bg-gradient-to-r from-[#FF6B00] to-[#FF8A35] text-white text-xs font-semibold rounded-xl shadow-md"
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
