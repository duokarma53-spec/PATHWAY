"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  ArrowLeft,
  Mail,
  Phone,
  MessageCircle,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Globe,
  Upload,
  ShieldCheck,
  Send,
  Trash2,
  Eye,
  Download,
  Lock,
  HardDrive,
  FilePlus2,
  Loader2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Modal } from "@/components/ui/modal"
import { DatePicker } from "@/components/ui/date-picker"
import { StatusBadge, PriorityBadge } from "@/components/ui/status-badge"
import type {
  ActivityLog,
  Appointment,
  Application,
  CRMTask,
  PaymentRecord,
  Student,
  StudentDocument,
} from "@/lib/crm-types"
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
import Link from "next/link"
import { toast } from "sonner"
import { useRouter } from "next/navigation"

interface NoteItem {
  id: string
  author: string
  role: string
  content: string
  timestamp: string
  isPinned?: boolean
}

const STUDENT_STATUS_MAP: Record<string, Student["status"]> = {
  active: "Application",
  enrolled: "Enrolled",
  visa_approved: "Visa Approved",
  pre_departure: "Visa Processing",
  alumni: "Completed",
  inactive: "Lost",
}

export function StudentDetailClient({ studentId }: { studentId: string }) {
  const router = useRouter()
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

  const [loading, setLoading] = React.useState(true)
  const [notFound, setNotFound] = React.useState(false)
  const [student, setStudent] = React.useState<Student | null>(null)
  const [studentApps, setStudentApps] = React.useState<Application[]>([])
  const [docs, setDocs] = React.useState<StudentDocument[]>([])
  const [tasks, setTasks] = React.useState<CRMTask[]>([])
  const [studentAppts, setStudentAppts] = React.useState<Appointment[]>([])
  const [studentPayments, setStudentPayments] = React.useState<PaymentRecord[]>([])
  const [notes, setNotes] = React.useState<NoteItem[]>([])
  const [activityLogs, setActivityLogs] = React.useState<ActivityLog[]>([])
  const [newNote, setNewNote] = React.useState("")

  const [activeTab, setActiveTab] = React.useState<
    "overview" | "applications" | "documents" | "tasks" | "appointments" | "notes" | "payments" | "activity"
  >("overview")

  // Local Vault Upload / Preview states
  const [showDocModal, setShowDocModal] = React.useState(false)
  const [docModalMode, setDocModalMode] = React.useState<"upload" | "request">("upload")
  const [fulfillingDoc, setFulfillingDoc] = React.useState<StudentDocument | null>(null)
  const [docCategory, setDocCategory] = React.useState<StudentDocument["category"]>("Passport")
  const [docTitle, setDocTitle] = React.useState("")
  const [docExpiry, setDocExpiry] = React.useState("")
  const [docNotes, setDocNotes] = React.useState("")
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [docModalError, setDocModalError] = React.useState<string | null>(null)
  const [docModalDirty, setDocModalDirty] = React.useState(false)
  const [submittingDoc, setSubmittingDoc] = React.useState(false)

  const [previewDoc, setPreviewDoc] = React.useState<StudentDocument | null>(null)
  const [previewFile, setPreviewFile] = React.useState<File | null>(null)

  const loadStudentBundle = React.useCallback(async () => {
    try {
      const supabase = createClient()
      const { data: stuRow, error: stuErr } = await supabase
        .from("students")
        .select("*, profiles(full_name)")
        .eq("id", studentId)
        .maybeSingle()

      if (stuErr || !stuRow) {
        setNotFound(true)
        setLoading(false)
        return
      }

      const fullName = `${stuRow.first_name || ""} ${stuRow.last_name || ""}`.trim() || "Student"
      const totalBilled = Number(stuRow.total_billed || 0)
      const totalPaid = Number(stuRow.total_paid || 0)

      const mappedStudent: Student = {
        id: stuRow.id,
        studentCode: `STU-${String(stuRow.id).replace(/-/g, "").slice(0, 4).toUpperCase()}`,
        name: fullName,
        avatar: fullName
          .split(" ")
          .map((p: string) => p[0])
          .join("")
          .slice(0, 2)
          .toUpperCase(),
        email: stuRow.email || "",
        phone: stuRow.phone || "",
        dob: stuRow.dob || "—",
        passportNumber: stuRow.passport_number || "Not provided",
        city: stuRow.city || "—",
        country: stuRow.country || "India",
        highestQualification: stuRow.grade_level || "Graduate",
        institution: stuRow.current_institution || "—",
        gpaOrPercentage: stuRow.academic_score || "—",
        englishTest: stuRow.english_test_score ? "Test Score" : "IELTS / PTE",
        englishScore: stuRow.english_test_score || "Pending",
        destination: stuRow.target_country || "Study Abroad",
        course: stuRow.career_goals || "Higher Education",
        intake: stuRow.target_intake || "Upcoming Intake",
        counsellor: stuRow.profiles?.full_name || "Counsellor",
        status: STUDENT_STATUS_MAP[stuRow.status] || "Application",
        visaStatus: stuRow.status === "visa_approved" ? "Approved" : "Not Applied",
        enrollmentStatus: stuRow.status === "enrolled" ? "Enrolled" : "Pending",
        documentProgress: Number(stuRow.document_progress || 0),
        totalPaid,
        balanceDue: Math.max(0, totalBilled - totalPaid),
        createdAt: stuRow.created_at ? new Date(stuRow.created_at).toISOString().slice(0, 10) : "",
        applicationsCount: 0,
      }

      const [appsRes, docsRes, tasksRes, apptsRes, payRes, notesRes, logsRes] = await Promise.all([
        supabase
          .from("applications")
          .select("*, universities(name, country)")
          .eq("student_id", studentId)
          .order("created_at", { ascending: false }),
        supabase
          .from("documents")
          .select("*, students(first_name, last_name)")
          .eq("student_id", studentId)
          .eq("pending_local_delete", false)
          .order("created_at", { ascending: false }),
        supabase
          .from("tasks")
          .select("*, profiles(full_name)")
          .eq("student_id", studentId)
          .order("due_date", { ascending: true }),
        supabase
          .from("appointments")
          .select("*, profiles(full_name)")
          .eq("student_id", studentId)
          .order("scheduled_at", { ascending: false }),
        supabase
          .from("payments")
          .select("*")
          .eq("student_id", studentId)
          .order("created_at", { ascending: false }),
        supabase
          .from("notes")
          .select("*, profiles(full_name, role)")
          .eq("student_id", studentId)
          .order("created_at", { ascending: false }),
        supabase
          .from("audit_logs")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(30),
      ])

      mappedStudent.applicationsCount = appsRes.data?.length || 0
      setStudent(mappedStudent)

      if (appsRes.data) {
        setStudentApps(
          appsRes.data.map((a) => ({
            id: a.id,
            applicationCode: a.application_ref || `APP-${String(a.id).slice(0, 6).toUpperCase()}`,
            studentId: a.student_id,
            studentName: fullName,
            university: a.universities?.name || "University",
            country: a.universities?.country || mappedStudent.destination,
            course: a.course_name || "Degree Program",
            intake: a.intake_term || "Upcoming",
            counsellor: mappedStudent.counsellor,
            applicationDate: a.submission_date || "",
            deadline: a.deadline || "Rolling",
            status: "Application Submitted",
            offerStatus: "Pending",
            depositStatus: "Not Required",
            visaStatus: "Not Started",
            fees: a.tuition_fee || "—",
          }))
        )
      }

      if (docsRes.data) {
        setDocs(docsRes.data.map(mapDbDocumentToUi))
      }

      if (tasksRes.data) {
        setTasks(
          tasksRes.data.map((t) => ({
            id: t.id,
            title: t.title,
            description: t.description || "",
            assignedStaff: t.profiles?.full_name || mappedStudent.counsellor,
            entityType: "Student",
            entityId: studentId,
            entityName: fullName,
            dueDate: t.due_date || new Date().toISOString(),
            dueTime: t.due_date ? new Date(t.due_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "",
            priority:
              t.priority === "urgent"
                ? "Urgent"
                : t.priority === "high"
                ? "High"
                : t.priority === "low"
                ? "Low"
                : "Medium",
            status:
              t.status === "completed"
                ? "Completed"
                : t.status === "in_progress"
                ? "In Progress"
                : "Pending",
            category: "Document Request",
          }))
        )
      }

      if (apptsRes.data) {
        setStudentAppts(
          apptsRes.data.map((a) => ({
            id: a.id,
            studentId,
            studentName: fullName,
            counsellor: a.profiles?.full_name || mappedStudent.counsellor,
            type: "Initial Counselling",
            date: a.scheduled_at ? new Date(a.scheduled_at).toISOString().slice(0, 10) : "",
            time: a.scheduled_at ? new Date(a.scheduled_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "",
            duration: `${a.duration_minutes || 45} mins`,
            mode: a.mode || "Office In-Person",
            status:
              a.status === "completed"
                ? "Completed"
                : a.status === "cancelled"
                ? "Cancelled"
                : a.status === "no_show"
                ? "No-Show"
                : "Scheduled",
            notes: a.notes || "",
          }))
        )
      }

      if (payRes.data) {
        setStudentPayments(
          payRes.data.map((p) => {
            const amt = Number(p.total_amount || 0)
            const paid = Number(p.paid_amount || 0)
            return {
              id: p.id,
              invoiceRef: p.invoice_ref,
              studentId,
              studentName: fullName,
              service: p.service_description,
              amount: amt,
              amountPaid: paid,
              remaining: Math.max(0, amt - paid),
              paymentDate: p.payment_date || "",
              method: (p.payment_method as PaymentRecord["method"]) || "Bank Transfer",
              status:
                p.status === "paid"
                  ? "Paid"
                  : p.status === "partial"
                  ? "Partial"
                  : p.status === "overdue"
                  ? "Overdue"
                  : "Pending",
            }
          })
        )
      }

      if (notesRes.data) {
        setNotes(
          notesRes.data.map((n) => ({
            id: n.id,
            author: n.profiles?.full_name || "Counsellor",
            role: n.profiles?.role || "Staff",
            content: n.content,
            timestamp: n.created_at ? new Date(n.created_at).toLocaleString() : "",
            isPinned: Boolean(n.is_pinned),
          }))
        )
      }

      if (logsRes.data) {
        setActivityLogs(
          logsRes.data.map((l) => ({
            id: l.id,
            actor: l.actor_name || "Staff",
            actorRole: "Staff",
            action: l.action,
            entity: fullName,
            entityCode: String(l.entity_id || "").slice(0, 8),
            timestamp: l.created_at ? new Date(l.created_at).toLocaleString() : "",
            type: (l.entity_type as ActivityLog["type"]) || "student",
          }))
        )
      }
    } catch (err) {
      console.error("Error loading student profile:", err)
    } finally {
      setLoading(false)
    }
  }, [studentId])

  React.useEffect(() => {
    loadStudentBundle()
    const supabase = createClient()
    const channel = supabase
      .channel(`student-${studentId}-realtime`)
      .on("postgres_changes", { event: "*", schema: "public", table: "documents", filter: `student_id=eq.${studentId}` }, () => loadStudentBundle())
      .on("postgres_changes", { event: "*", schema: "public", table: "notes", filter: `student_id=eq.${studentId}` }, () => loadStudentBundle())
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [studentId, loadStudentBundle])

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
      await unlockVault()
    }
    if (canReadDocLocally(doc) && doc.localRelativePath) {
      setPreviewFile(await readDocumentFromVault(doc.localRelativePath))
    } else {
      setPreviewFile(null)
    }
    setPreviewDoc(doc)
  }

  const handleDownloadLocal = async (doc: StudentDocument, existing?: File | null) => {
    if (!canReadDocLocally(doc) || !doc.localRelativePath) {
      toast.error(`Stored locally on ${doc.vaultLabel || "the host laptop"}`)
      return
    }
    const file = existing || (await readDocumentFromVault(doc.localRelativePath))
    if (!file) {
      toast.error("File not found on disk")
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

  const handleVerifyDoc = async (doc: StudentDocument) => {
    const supabase = createClient()
    const { error } = await supabase
      .from("documents")
      .update({ status: STATUS_UI_TO_DB.Approved, is_verified: true, updated_at: new Date().toISOString() })
      .eq("id", doc.id)

    if (error) {
      toast.error("Failed to approve document")
      return
    }
    await recalculateStudentDocumentProgress(studentId)
    await logDocumentAudit("document_approved", doc.id, profile.name, { fileName: doc.fileName })
    toast.success("Document verified and approved")
    loadStudentBundle()
  }

  const handleDeleteDoc = async (doc: StudentDocument) => {
    if (!window.confirm(`Remove "${doc.fileName}"?`)) return
    await deleteDocumentFromVault(doc.id, doc.localRelativePath)
    await recalculateStudentDocumentProgress(studentId)
    toast.success("Document removed")
    loadStudentBundle()
  }

  const handleDocModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittingDoc(true)
    try {
      const supabase = createClient()
      const categoryDb = CATEGORY_UI_TO_DB[docCategory]

      if (docModalMode === "request") {
        const label = docTitle.trim() || `${docCategory} (Requested)`
        const { error } = await supabase.from("documents").insert([
          {
            student_id: studentId,
            document_type: label,
            category: categoryDb,
            file_name: label,
            file_url: null,
            file_size_kb: 0,
            storage_mode: "requested",
            status: "requested",
            is_verified: false,
            expiry_date: docExpiry || null,
            notes: docNotes || null,
          },
        ])
        if (error) throw error
        await recalculateStudentDocumentProgress(studentId)
        toast.success("Document request added")
        setShowDocModal(false)
        loadStudentBundle()
        return
      }

      if (!selectedFile) {
        toast.error("Please select a file")
        return
      }
      if (vaultStatus === "unlinked") {
        const linked = await linkVault("Office Laptop Vault")
        if (!linked) return
      } else if (vaultStatus === "locked") {
        const unlocked = await unlockVault()
        if (!unlocked) return
      } else if (vaultStatus === "unsupported") {
        toast.error("Raw files can only be saved from desktop Chrome/Edge.")
        return
      }

      const res = await saveDocumentToVault({
        docId: fulfillingDoc?.id,
        studentId,
        documentType: docTitle.trim() || docCategory,
        category: categoryDb,
        file: selectedFile,
        expiryDate: docExpiry || null,
        notes: docNotes || null,
      })

      if (!res.success) {
        toast.error(res.error || "Failed to save locally")
        return
      }

      await recalculateStudentDocumentProgress(studentId)
      await logDocumentAudit("document_uploaded_local", res.docId, profile.name, {
        fileName: selectedFile.name,
      })
      toast.success(
        res.queuedOffline
          ? "Saved locally — metadata queued for sync"
          : "Saved to Laptop Local Vault & synced"
      )
      setShowDocModal(false)
      setFulfillingDoc(null)
      setSelectedFile(null)
      loadStudentBundle()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed")
    } finally {
      setSubmittingDoc(false)
    }
  }

  const handleDeleteStudent = async () => {
    if (!student) return
    if (!window.confirm(`Are you sure you want to delete student "${student.name}"?`)) return
    const supabase = createClient()
    const { error } = await supabase.from("students").delete().eq("id", student.id)
    if (error) {
      toast.error("Failed to delete student")
      return
    }
    toast.success(`Student "${student.name}" deleted`)
    router.push("/students")
  }

  const handleToggleTask = async (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId)
    if (!target) return
    const nextCompleted = target.status !== "Completed"
    const supabase = createClient()
    const { error } = await supabase
      .from("tasks")
      .update({ status: nextCompleted ? "completed" : "pending" })
      .eq("id", taskId)
    if (error) {
      toast.error(error.message || "Failed to update task")
      return
    }
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status: nextCompleted ? "Completed" : "Pending" } : t
      )
    )
    toast.success("Task updated")
  }

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNote.trim()) return
    const supabase = createClient()
    const { data, error } = await supabase
      .from("notes")
      .insert([{ content: newNote.trim(), student_id: studentId }])
      .select()
      .single()

    if (error) {
      toast.error("Failed to save note")
      return
    }

    setNotes((prev) => [
      {
        id: data?.id || "sn-" + Date.now(),
        author: profile.name,
        role: profile.role,
        content: newNote.trim(),
        timestamp: "Just now",
      },
      ...prev,
    ])
    setNewNote("")
    toast.success("Internal note saved to Supabase")
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-[var(--ds-text-secondary)] gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--ds-accent)]" />
        <p className="text-xs">Loading live student profile from Supabase...</p>
      </div>
    )
  }

  if (notFound || !student) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center gap-3">
        <h2 className="text-xl font-bold text-[var(--ds-text)]">Student Not Found</h2>
        <p className="text-xs text-[var(--ds-text-secondary)]">This student record does not exist in Supabase.</p>
        <Button asChild variant="outline" size="sm" className="rounded-[8px]">
          <Link href="/students">Back to Students</Link>
        </Button>
      </div>
    )
  }

  const tabs = [
    { id: "overview", label: "Overview", count: null },
    { id: "applications", label: "Applications", count: studentApps.length },
    { id: "documents", label: "Documents", count: docs.length },
    { id: "tasks", label: "Tasks", count: tasks.length },
    { id: "appointments", label: "Appointments", count: studentAppts.length },
    { id: "notes", label: "Notes", count: notes.length },
    { id: "payments", label: "Payments", count: studentPayments.length },
    { id: "activity", label: "Activity", count: null },
  ]

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Back button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="rounded-[8px] bg-[var(--ds-bg)] hover:bg-[var(--ds-accent-subtle)] text-[var(--ds-text)] hover:text-[var(--ds-accent)] border border-[var(--ds-border)] text-xs h-8 px-3"
          >
            <Link href="/students" className="flex items-center gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Students
            </Link>
          </Button>
          <span className="text-[var(--ds-text-secondary)]">•</span>
          <span className="text-xs tabular-nums font-semibold px-2 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-accent)]">
            {student.studentCode}
          </span>
          <span className="text-xs text-[var(--ds-text-secondary)] hidden sm:inline">
            Enrolled since {student.createdAt}
          </span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleDeleteStudent}
          className="border-[var(--ds-danger)]/40 bg-[var(--ds-danger-subtle)] text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] hover:text-[var(--ds-danger)] rounded-[8px] text-xs h-8 px-3 flex items-center gap-1.5"
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete Student
        </Button>
      </div>

      {/* Header Profile Card */}
      <div className="relative rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] p-6 md:p-8 overflow-hidden">
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start md:items-center gap-5">
            <div className="h-16 w-16 md:h-20 md:w-20 rounded-[8px] bg-[var(--ds-accent-subtle)] border-2 border-[var(--ds-accent)] flex items-center justify-center font-extrabold text-xl md:text-2xl text-[var(--ds-accent)] shrink-0">
              {student.avatar || student.name.slice(0, 2).toUpperCase()}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--ds-text)]">
                  {student.name}
                </h1>
                <StatusBadge status={student.status} />
                <span className="px-2.5 py-0.5 rounded-[4px] text-xs font-semibold bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-border)] flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3" /> Visa: {student.visaStatus}
                </span>
              </div>

              <p className="text-xs md:text-sm text-[var(--ds-text-secondary)] flex flex-wrap items-center gap-2">
                <span>Target: <strong className="text-[var(--ds-text)]">{student.course}</strong></span>
                <span className="text-[var(--ds-text-secondary)]">•</span>
                <span className="inline-flex items-center gap-1 text-[var(--ds-text)]">
                  <Globe className="h-3.5 w-3.5 text-[var(--ds-accent)]" />
                  {student.destination}
                </span>
                <span className="text-[var(--ds-text-secondary)]">•</span>
                <span>Intake: <strong className="text-[var(--ds-accent)]">{student.intake}</strong></span>
                <span className="text-[var(--ds-text-secondary)]">•</span>
                <span>Counsellor: <strong className="text-[var(--ds-text)]">{student.counsellor}</strong></span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {student.phone && (
              <>
                <a
                  href={`tel:${student.phone}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[var(--ds-bg)] hover:bg-[var(--ds-accent-subtle)] text-[var(--ds-text)] border border-[var(--ds-border)]"
                >
                  <Phone className="h-3.5 w-3.5 text-[var(--ds-accent)]" /> Call
                </a>
                <a
                  href={`https://wa.me/${student.phone.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[var(--ds-success-subtle)] hover:bg-[var(--ds-success-subtle)] text-[var(--ds-success)] border border-[var(--ds-border)]"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              </>
            )}
            {student.email && (
              <a
                href={`mailto:${student.email}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[var(--ds-bg)] hover:bg-[var(--ds-accent-subtle)] text-[var(--ds-text)] border border-[var(--ds-border)]"
              >
                <Mail className="h-3.5 w-3.5 text-[var(--ds-warning)]" /> Email
              </a>
            )}
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-[var(--ds-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <span className="text-xs font-medium text-[var(--ds-text-secondary)] whitespace-nowrap">Documents Verified:</span>
            <div className="flex-1 bg-[var(--ds-bg)] h-2.5 rounded-[4px] overflow-hidden border border-[var(--ds-border)]">
              <div
                className="bg-emerald-400 h-full rounded-[4px] transition-all duration-500"
                style={{ width: `${student.documentProgress}%` }}
              />
            </div>
            <span className="text-xs font-bold text-[var(--ds-success)] tabular-nums">{student.documentProgress}%</span>
          </div>

          <div className="flex items-center gap-5 text-xs">
            <div>
              <span className="text-[var(--ds-text-secondary)]">Total Paid: </span>
              <strong className="text-[var(--ds-text)]">₹{student.totalPaid.toLocaleString("en-IN")}</strong>
            </div>
            <div>
              <span className="text-[var(--ds-text-secondary)]">Balance Due: </span>
              <strong className={student.balanceDue > 0 ? "text-[var(--ds-warning)] font-bold" : "text-[var(--ds-success)]"}>
                ₹{student.balanceDue.toLocaleString("en-IN")}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-[var(--ds-border)] flex items-center gap-1 overflow-x-auto custom-scrollbar pb-px">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`px-4 py-3 text-xs md:text-sm font-semibold rounded-t-xl transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === tab.id
                ? "border-orange-500 text-[var(--ds-accent)] bg-[var(--ds-accent-subtle)]"
                : "border-transparent text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] hover:bg-[var(--ds-bg)]"
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== null && (
              <span
                className={`px-2 py-0.5 rounded-[4px] text-[10px] font-bold ${
                  activeTab === tab.id
                    ? "bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-accent)]"
                    : "bg-[var(--ds-bg)] text-[var(--ds-text-secondary)]"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--ds-border)] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--ds-text)] flex items-center gap-2">
                <Globe className="h-4 w-4 text-[var(--ds-accent)]" /> Personal &amp; Identification
              </h3>
            </div>
            <div className="p-6 grid grid-cols-2 gap-5 text-xs md:text-sm">
              <div>
                <p className="text-[var(--ds-text-secondary)] text-[11px] font-semibold">Passport Number</p>
                <p className="font-semibold text-[var(--ds-text)] tabular-nums">{student.passportNumber}</p>
              </div>
              <div>
                <p className="text-[var(--ds-text-secondary)] text-[11px] font-semibold">Date of Birth</p>
                <p className="font-medium text-[var(--ds-text)]">{student.dob}</p>
              </div>
              <div>
                <p className="text-[var(--ds-text-secondary)] text-[11px] font-semibold">City &amp; Country</p>
                <p className="font-medium text-[var(--ds-text)]">{student.city}, {student.country}</p>
              </div>
              <div>
                <p className="text-[var(--ds-text-secondary)] text-[11px] font-semibold">Enrolled Since</p>
                <p className="font-medium text-[var(--ds-text)]">{student.createdAt}</p>
              </div>
            </div>
          </div>

          <div className="rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--ds-border)] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--ds-text)] flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[var(--ds-success)]" /> Academic &amp; English Scores
              </h3>
            </div>
            <div className="p-6 grid grid-cols-2 gap-5 text-xs md:text-sm">
              <div>
                <p className="text-[var(--ds-text-secondary)] text-[11px] font-semibold">Qualification</p>
                <p className="font-semibold text-[var(--ds-text)]">{student.highestQualification}</p>
              </div>
              <div>
                <p className="text-[var(--ds-text-secondary)] text-[11px] font-semibold">Institution</p>
                <p className="font-medium text-[var(--ds-text)]">{student.institution}</p>
              </div>
              <div>
                <p className="text-[var(--ds-text-secondary)] text-[11px] font-semibold">Score</p>
                <p className="font-bold text-[var(--ds-success)]">{student.gpaOrPercentage}</p>
              </div>
              <div>
                <p className="text-[var(--ds-text-secondary)] text-[11px] font-semibold">English Score</p>
                <p className="font-bold text-[var(--ds-accent)]">{student.englishScore}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "applications" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[var(--ds-text)]">University Applications ({studentApps.length})</h3>
            <Button size="sm" asChild className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white text-xs rounded-[8px]">
              <Link href="/applications">View Pipeline</Link>
            </Button>
          </div>
          {studentApps.length === 0 ? (
            <p className="text-xs text-[var(--ds-text-secondary)] py-8 text-center rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)]">
              No university applications linked to this student yet.
            </p>
          ) : (
            <div className="grid gap-3">
              {studentApps.map((app) => (
                <div key={app.id} className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-base font-bold text-[var(--ds-text)]">{app.university}</h4>
                        <StatusBadge status={app.status} />
                      </div>
                      <p className="text-xs text-[var(--ds-text-secondary)]">
                        {app.course} • {app.country} • Intake: <strong className="text-[var(--ds-accent)]">{app.intake}</strong>
                      </p>
                      <p className="text-[11px] text-[var(--ds-text-secondary)] tabular-nums">
                        Ref: {app.applicationCode} • Tuition: {app.fees} • Deadline: {app.deadline}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "documents" && (
        <div className="space-y-4">
          <VaultBanner documents={docs} />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[var(--ds-text)]">Student Documents ({docs.length})</h3>
              <p className="text-xs text-[var(--ds-text-secondary)]">Raw files live on your laptop SSD; metadata syncs across devices.</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setDocModalMode("request")
                  setFulfillingDoc(null)
                  setShowDocModal(true)
                }}
                className="border-[var(--ds-border)] bg-[var(--ds-bg)] text-xs rounded-[8px]"
              >
                <FilePlus2 className="h-3.5 w-3.5 mr-1.5 text-[var(--ds-warning)]" /> Request Doc
              </Button>
              {vaultStatus !== "unsupported" && (
                <Button
                  size="sm"
                  onClick={() => {
                    setDocModalMode("upload")
                    setFulfillingDoc(null)
                    setShowDocModal(true)
                  }}
                  className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white text-xs rounded-[8px]"
                >
                  <Upload className="h-3.5 w-3.5 mr-1.5" /> Save to Local Vault
                </Button>
              )}
            </div>
          </div>

          {docs.length === 0 ? (
            <p className="text-xs text-[var(--ds-text-secondary)] py-8 text-center rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)]">
              No documents uploaded or requested for {student.name} yet.
            </p>
          ) : (
            <div className="grid gap-3">
              {docs.map((doc) => {
                const readable = canReadDocLocally(doc)
                return (
                  <div key={doc.id} className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="h-10 w-10 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-accent)] shrink-0">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[var(--ds-text)] truncate">{doc.fileName}</p>
                          <p className="text-xs text-[var(--ds-text-secondary)]">
                            {doc.category} • {doc.fileSize} • {doc.uploadDate}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            {doc.storageMode === "requested" ? (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)] border border-[var(--ds-border)]">
                                Pending Local Upload
                              </span>
                            ) : readable ? (
                              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-[var(--ds-success-subtle)] text-[var(--ds-success)] border border-[var(--ds-border)]">
                                <HardDrive className="h-3 w-3" /> Ready on This Laptop
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-white/5 text-[var(--ds-text-secondary)] border border-[var(--ds-border)]">
                                <Lock className="h-3 w-3 text-[var(--ds-warning)]" /> {doc.vaultLabel || "Laptop Only"}
                              </span>
                            )}
                            {doc.notes && <span className="text-[11px] text-[var(--ds-accent)] italic">{doc.notes}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <StatusBadge status={doc.status} />
                        {doc.storageMode === "requested" && vaultStatus !== "unsupported" ? (
                          <Button
                            size="sm"
                            onClick={() => {
                              setDocModalMode("upload")
                              setFulfillingDoc(doc)
                              setDocCategory(doc.category)
                              setDocTitle(doc.documentType)
                              setShowDocModal(true)
                            }}
                            className="h-8 text-xs bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-accent)] rounded-[8px]"
                          >
                            <Upload className="h-3.5 w-3.5 mr-1" /> Attach
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenPreview(doc)}
                            className="h-8 text-xs text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]"
                          >
                            <Eye className="h-3.5 w-3.5 mr-1" /> {readable ? "Open" : "Info"}
                          </Button>
                        )}
                        {readable && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownloadLocal(doc)}
                            className="h-8 w-8 p-0 text-[var(--ds-accent)]"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        {!doc.verified && doc.storageMode === "local_vault" && (
                          <Button
                            size="sm"
                            onClick={() => handleVerifyDoc(doc)}
                            className="h-8 text-xs bg-emerald-500 hover:bg-emerald-600 text-white rounded-[8px]"
                          >
                            Verify &amp; Approve
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteDoc(doc)}
                          className="h-8 w-8 p-0 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "tasks" && (
        <div className="space-y-4">
          <h3 className="text-base font-bold text-[var(--ds-text)]">Assigned Tasks &amp; Follow-ups</h3>
          {tasks.length === 0 ? (
            <p className="text-xs text-[var(--ds-text-secondary)] py-8 text-center rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)]">
              No tasks assigned to this student yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {tasks.map((t) => (
                <div key={t.id} className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => handleToggleTask(t.id)}
                        className={`h-5 w-5 rounded-[4px] border flex items-center justify-center ${
                          t.status === "Completed"
                            ? "bg-emerald-500 border-emerald-500 text-white"
                            : "border-[var(--ds-border)] bg-[var(--ds-bg)]"
                        }`}
                      >
                        {t.status === "Completed" && <CheckCircle2 className="h-4 w-4" />}
                      </button>
                      <div>
                        <p
                          className={`text-sm font-semibold ${
                            t.status === "Completed" ? "line-through text-[var(--ds-text-secondary)]" : "text-[var(--ds-text)]"
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-xs text-[var(--ds-text-secondary)] mt-0.5">
                          Due: {new Date(t.dueDate).toLocaleDateString()} • Assigned: {t.assignedStaff}
                        </p>
                      </div>
                    </div>
                    <PriorityBadge priority={t.priority} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "appointments" && (
        <div className="space-y-4">
          <h3 className="text-base font-bold text-[var(--ds-text)]">Counselling Appointments</h3>
          {studentAppts.length === 0 ? (
            <p className="text-xs text-[var(--ds-text-secondary)] py-8 text-center rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)]">
              No appointments scheduled for this student.
            </p>
          ) : (
            <div className="grid gap-3">
              {studentAppts.map((apt) => (
                <div key={apt.id} className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[var(--ds-text)]">{apt.type}</p>
                    <p className="text-xs text-[var(--ds-text-secondary)] mt-0.5">
                      {apt.date} at {apt.time} ({apt.mode}) with {apt.counsellor}
                    </p>
                    {apt.notes && <p className="text-[11px] text-[var(--ds-text-secondary)] italic mt-0.5">&ldquo;{apt.notes}&rdquo;</p>}
                  </div>
                  <StatusBadge status={apt.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "notes" && (
        <div className="space-y-4">
          <form onSubmit={handleAddNote} className="space-y-2.5">
            <textarea
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Write a confidential note on this student profile..."
              rows={3}
              className="w-full rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] p-3 text-xs text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] outline-none focus:border-[var(--ds-accent)]"
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white text-xs rounded-[8px]">
                <Send className="h-3.5 w-3.5 mr-1.5" /> Post Note
              </Button>
            </div>
          </form>

          <div className="space-y-3 pt-2">
            {notes.map((n) => (
              <div key={n.id} className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--ds-text)]">{n.author} ({n.role})</span>
                  <span className="text-[10px] text-[var(--ds-text-secondary)]">{n.timestamp}</span>
                </div>
                <p className="text-xs text-[var(--ds-text-secondary)] whitespace-pre-wrap leading-relaxed">{n.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "payments" && (
        <div className="space-y-4">
          <h3 className="text-base font-bold text-[var(--ds-text)]">Invoices &amp; Payment Records</h3>
          {studentPayments.length === 0 ? (
            <p className="text-xs text-[var(--ds-text-secondary)] py-8 text-center rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)]">
              No payment records for this student yet.
            </p>
          ) : (
            <div className="grid gap-3">
              {studentPayments.map((p) => (
                <div key={p.id} className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums text-xs text-[var(--ds-accent)] font-semibold">{p.invoiceRef}</span>
                      <StatusBadge status={p.status} />
                    </div>
                    <p className="text-sm font-bold text-[var(--ds-text)]">{p.service}</p>
                    <p className="text-xs text-[var(--ds-text-secondary)]">Paid via {p.method} on {p.paymentDate}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-[var(--ds-text)]">
                      ₹{p.amountPaid.toLocaleString("en-IN")} / ₹{p.amount.toLocaleString("en-IN")}
                    </p>
                    {p.remaining > 0 && (
                      <p className="text-xs text-[var(--ds-warning)] font-semibold">
                        ₹{p.remaining.toLocaleString("en-IN")} remaining
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "activity" && (
        <div className="space-y-4">
          <h3 className="text-base font-bold text-[var(--ds-text)]">Audit Activity History</h3>
          {activityLogs.length === 0 ? (
            <p className="text-xs text-[var(--ds-text-secondary)] py-8 text-center rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)]">
              No activity logs recorded yet.
            </p>
          ) : (
            <div className="space-y-3">
              {activityLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-3 p-3.5 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] text-xs">
                  <Clock className="h-4 w-4 text-[var(--ds-text-secondary)] mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <p className="text-[var(--ds-text-secondary)]">
                      <strong className="text-[var(--ds-accent)]">{log.actor}</strong> {log.action}
                    </p>
                    <span className="text-[10px] text-[var(--ds-text-secondary)]">{log.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        open={showDocModal}
        onOpenChange={(open) => {
          setShowDocModal(open)
          if (!open) {
            setDocModalError(null)
            setDocModalDirty(false)
          }
        }}
        title={docModalMode === "upload" ? "Save File to Local Vault" : "Request Document"}
        description={
          docModalMode === "upload"
            ? "File is stored on your laptop folder. Metadata syncs to Supabase."
            : "Creates a checklist request visible on all devices."
        }
        dirty={docModalDirty}
        className="sm:max-w-[460px]"
      >
        <form
          noValidate
          onSubmit={(e) => {
            if (docModalMode === "upload" && !selectedFile) {
              e.preventDefault()
              setDocModalError("Please select a file.")
              return
            }
            setDocModalError(null)
            setDocModalDirty(false)
            handleDocModalSubmit(e)
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="sd-doc-cat">Category</Label>
              <NativeSelect
                id="sd-doc-cat"
                value={docCategory}
                onChange={(e) => {
                  setDocCategory(e.target.value as StudentDocument["category"])
                  setDocModalDirty(true)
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
              <Label htmlFor="sd-doc-expiry">Expiry date</Label>
              <DatePicker
                id="sd-doc-expiry"
                value={docExpiry}
                onChange={(v) => {
                  setDocExpiry(v)
                  setDocModalDirty(true)
                }}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sd-doc-title">Document title</Label>
            <Input
              id="sd-doc-title"
              value={docTitle}
              onChange={(e) => {
                setDocTitle(e.target.value)
                setDocModalDirty(true)
              }}
              placeholder="e.g. Passport Front & Back"
            />
          </div>
          {docModalMode === "upload" && (
            <div className="space-y-1.5">
              <Label htmlFor="sd-doc-file">File *</Label>
              <Input
                id="sd-doc-file"
                type="file"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] || null)
                  setDocModalDirty(true)
                  setDocModalError(null)
                }}
                className="h-10 pt-2"
              />
              {docModalError && (
                <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                  {docModalError}
                </p>
              )}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="sd-doc-notes">Notes</Label>
            <Textarea
              id="sd-doc-notes"
              rows={3}
              value={docNotes}
              onChange={(e) => {
                setDocNotes(e.target.value)
                setDocModalDirty(true)
              }}
              placeholder="Optional verification notes"
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (docModalDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setDocModalDirty(false)
                setShowDocModal(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submittingDoc}>
              {submittingDoc ? "Saving..." : docModalMode === "upload" ? "Save Locally" : "Send Request"}
            </Button>
          </div>
        </form>
      </Modal>

      <DocumentPreviewDialog
        doc={previewDoc}
        previewFile={previewFile}
        canAccessLocalFile={previewDoc ? canReadDocLocally(previewDoc) : false}
        onClose={() => {
          setPreviewDoc(null)
          setPreviewFile(null)
        }}
        onDownloadLocal={previewDoc ? () => handleDownloadLocal(previewDoc, previewFile) : undefined}
      />
    </div>
  )
}
