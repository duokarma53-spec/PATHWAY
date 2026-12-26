"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  Globe,
  GraduationCap,
  HardDrive,
  Lock,
  Mail,
  Pencil,
  Phone,
  MessageCircle,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react"
import type {
  ActivityLog,
  Appointment,
  Application,
  CRMTask,
  PaymentRecord,
  Student,
  StudentDocument,
} from "@/lib/crm-types"
import type { ApplicationStatus } from "@/components/ui/status-badge"
import { DatePicker } from "@/components/ui/date-picker"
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
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwSkeleton,
  PwStatusBadge,
  PwTabs,
  PwTextarea,
  pwToast,
} from "@/components/design-system"

interface NoteItem {
  id: string
  author: string
  role: string
  content: string
  timestamp: string
  isPinned?: boolean
}

interface StudentEditForm {
  firstName: string
  lastName: string
  email: string
  phone: string
  dob: string
  passportNumber: string
  city: string
  country: string
  gradeLevel: string
  currentInstitution: string
  academicScore: string
  englishScore: string
  targetCountry: string
  careerGoals: string
  targetIntake: string
  status: string
}

const STUDENT_STATUS_MAP: Record<string, Student["status"]> = {
  active: "Application",
  enrolled: "Enrolled",
  visa_approved: "Visa Approved",
  pre_departure: "Visa Processing",
  alumni: "Completed",
  inactive: "Lost",
}

const DB_APP_STAGE_TO_UI: Record<string, ApplicationStatus> = {
  university_shortlisted: "Shortlisted",
  documents_pending: "Documents Pending",
  ready_to_apply: "Ready to Apply",
  application_submitted: "Application Submitted",
  under_university_review: "Under Review",
  conditional_offer_received: "Conditional Offer",
  unconditional_offer_received: "Unconditional Offer",
  deposit_pending: "Deposit Pending",
  fee_deposit_paid: "Deposit Paid",
  cas_i20_issued: "Visa Processing",
  visa_applied: "Visa Processing",
  visa_approved_enrolled: "Completed",
  rejected: "Rejected",
  withdrawn: "Rejected",
}

type DetailTab =
  | "overview"
  | "applications"
  | "documents"
  | "tasks"
  | "appointments"
  | "notes"
  | "payments"
  | "activity"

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
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [notFound, setNotFound] = React.useState(false)
  const [student, setStudent] = React.useState<Student | null>(null)
  const [editFormInitial, setEditFormInitial] = React.useState<StudentEditForm | null>(null)
  const [studentApps, setStudentApps] = React.useState<Application[]>([])
  const [docs, setDocs] = React.useState<StudentDocument[]>([])
  const [tasks, setTasks] = React.useState<CRMTask[]>([])
  const [studentAppts, setStudentAppts] = React.useState<Appointment[]>([])
  const [studentPayments, setStudentPayments] = React.useState<PaymentRecord[]>([])
  const [notes, setNotes] = React.useState<NoteItem[]>([])
  const [activityLogs, setActivityLogs] = React.useState<ActivityLog[]>([])
  const [newNote, setNewNote] = React.useState("")
  const [savingNote, setSavingNote] = React.useState(false)

  const [activeTab, setActiveTab] = React.useState<DetailTab>("overview")

  // Edit Student Modal state
  const [editOpen, setEditOpen] = React.useState(false)
  const [editForm, setEditForm] = React.useState<StudentEditForm>({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    dob: "",
    passportNumber: "",
    city: "",
    country: "India",
    gradeLevel: "",
    currentInstitution: "",
    academicScore: "",
    englishScore: "",
    targetCountry: "United Kingdom",
    careerGoals: "",
    targetIntake: "",
    status: "active",
  })
  const [editErrors, setEditErrors] = React.useState<Record<string, string>>({})
  const [editDirty, setEditDirty] = React.useState(false)
  const [savingEdit, setSavingEdit] = React.useState(false)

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
    setFetchError(null)
    try {
      const supabase = createClient()
      const { data: stuRow, error: stuErr } = await supabase
        .from("students")
        .select("*, profiles(full_name)")
        .eq("id", studentId)
        .maybeSingle()

      if (stuErr) {
        setFetchError(stuErr.message)
        setLoading(false)
        return
      }

      if (!stuRow) {
        setNotFound(true)
        setLoading(false)
        return
      }

      setNotFound(false)
      const fullName = `${stuRow.first_name || ""} ${stuRow.last_name || ""}`.trim() || "Student"
      const totalBilled = Number(stuRow.total_billed || 0)
      const totalPaid = Number(stuRow.total_paid || 0)

      setEditFormInitial({
        firstName: stuRow.first_name || "",
        lastName: stuRow.last_name || "",
        email: stuRow.email || "",
        phone: stuRow.phone || "",
        dob: stuRow.dob || "",
        passportNumber: stuRow.passport_number || "",
        city: stuRow.city || "",
        country: stuRow.country || "India",
        gradeLevel: stuRow.grade_level || "",
        currentInstitution: stuRow.current_institution || "",
        academicScore: stuRow.academic_score || "",
        englishScore: stuRow.english_test_score || "",
        targetCountry: stuRow.target_country || "United Kingdom",
        careerGoals: stuRow.career_goals || "",
        targetIntake: stuRow.target_intake || "",
        status: stuRow.status || "active",
      })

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
        counsellor: stuRow.profiles?.full_name || "Owner",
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
            status: DB_APP_STAGE_TO_UI[a.status] || "Shortlisted",
            offerStatus:
              a.offer_status === "conditional"
                ? "Conditional"
                : a.offer_status === "unconditional"
                ? "Unconditional"
                : a.offer_status === "declined"
                ? "Declined"
                : "Pending",
            depositStatus:
              a.deposit_status === "paid"
                ? "Paid"
                : a.deposit_status === "pending"
                ? "Pending"
                : "Not Required",
            visaStatus:
              a.visa_status === "granted"
                ? "Granted"
                : a.visa_status === "in_process"
                ? "In Process"
                : a.visa_status === "refused"
                ? "Refused"
                : "Not Started",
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
            dueDate: t.due_date || "",
            dueTime: t.due_date
              ? new Date(t.due_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : "",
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
            time: a.scheduled_at
              ? new Date(a.scheduled_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : "",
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
            author: n.profiles?.full_name || "Owner",
            role: n.profiles?.role || "Owner",
            content: n.content,
            timestamp: n.created_at ? new Date(n.created_at).toLocaleString("en-IN") : "",
            isPinned: Boolean(n.is_pinned),
          }))
        )
      }

      if (logsRes.data) {
        setActivityLogs(
          logsRes.data.map((l) => ({
            id: l.id,
            actor: l.actor_name || "Owner",
            actorRole: "Owner",
            action: l.action,
            entity: fullName,
            entityCode: String(l.entity_id || "").slice(0, 8),
            timestamp: l.created_at ? new Date(l.created_at).toLocaleString("en-IN") : "",
            type: (l.entity_type as ActivityLog["type"]) || "student",
          }))
        )
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load student profile")
    } finally {
      setLoading(false)
    }
  }, [studentId])

  React.useEffect(() => {
    loadStudentBundle()
    const supabase = createClient()
    const channel = supabase
      .channel(`student-${studentId}-realtime`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "documents", filter: `student_id=eq.${studentId}` },
        () => loadStudentBundle()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notes", filter: `student_id=eq.${studentId}` },
        () => loadStudentBundle()
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [studentId, loadStudentBundle])

  const openEditModal = () => {
    if (!editFormInitial) return
    setEditForm(editFormInitial)
    setEditErrors({})
    setEditDirty(false)
    setEditOpen(true)
  }

  const updateEditField = <K extends keyof StudentEditForm>(key: K, value: StudentEditForm[K]) => {
    setEditForm((prev) => ({ ...prev, [key]: value }))
    setEditDirty(true)
    if (editErrors[key]) {
      setEditErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    }
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errors: Record<string, string> = {}
    if (!editForm.firstName.trim()) errors.firstName = "First name is required."
    if (!editForm.lastName.trim()) errors.lastName = "Last name is required."
    if (editForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.email.trim())) {
      errors.email = "Enter a valid email address."
    }

    if (Object.keys(errors).length > 0) {
      setEditErrors(errors)
      return
    }

    setSavingEdit(true)
    const supabase = createClient()
    const { error } = await supabase
      .from("students")
      .update({
        first_name: editForm.firstName.trim(),
        last_name: editForm.lastName.trim(),
        email: editForm.email.trim() || null,
        phone: editForm.phone.trim() || null,
        dob: editForm.dob.trim() || null,
        passport_number: editForm.passportNumber.trim() || null,
        city: editForm.city.trim() || null,
        country: editForm.country.trim() || "India",
        grade_level: editForm.gradeLevel.trim() || null,
        current_institution: editForm.currentInstitution.trim() || null,
        academic_score: editForm.academicScore.trim() || null,
        english_test_score: editForm.englishScore.trim() || null,
        target_country: editForm.targetCountry.trim() || "United Kingdom",
        career_goals: editForm.careerGoals.trim() || null,
        target_intake: editForm.targetIntake.trim() || null,
        status: editForm.status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", studentId)

    setSavingEdit(false)
    if (error) {
      pwToast.error("Failed to save student", error.message)
      return
    }

    setEditDirty(false)
    setEditOpen(false)
    pwToast.success("Student profile updated")
    loadStudentBundle()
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
      pwToast.error(`Stored locally on ${doc.vaultLabel || "the host laptop"}`)
      return
    }
    const file = existing || (await readDocumentFromVault(doc.localRelativePath))
    if (!file) {
      pwToast.error("File not found on disk")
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
      .update({
        status: STATUS_UI_TO_DB.Approved,
        is_verified: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", doc.id)

    if (error) {
      pwToast.error("Failed to approve document", error.message)
      return
    }
    await recalculateStudentDocumentProgress(studentId)
    await logDocumentAudit("document_approved", doc.id, profile.name, { fileName: doc.fileName })
    pwToast.success("Document verified and approved")
    loadStudentBundle()
  }

  const handleDeleteDoc = async (doc: StudentDocument) => {
    if (!window.confirm(`Remove "${doc.fileName}"?`)) return
    await deleteDocumentFromVault(doc.id, doc.localRelativePath)
    await recalculateStudentDocumentProgress(studentId)
    pwToast.success("Document removed")
    loadStudentBundle()
  }

  const handleDocModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (docModalMode === "upload" && !selectedFile) {
      setDocModalError("Please select a file.")
      return
    }
    setDocModalError(null)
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
        pwToast.success("Document request added")
        setDocModalDirty(false)
        setShowDocModal(false)
        loadStudentBundle()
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
        pwToast.error("Raw files can only be saved from desktop Chrome/Edge.")
        return
      }

      const res = await saveDocumentToVault({
        docId: fulfillingDoc?.id,
        studentId,
        studentName: student?.name,
        documentType: docTitle.trim() || docCategory,
        category: categoryDb,
        file: selectedFile,
        expiryDate: docExpiry || null,
        notes: docNotes || null,
      })

      if (!res.success) {
        pwToast.error(res.error || "Failed to save locally")
        return
      }

      const savedFileRef = selectedFile
      await recalculateStudentDocumentProgress(studentId)
      await logDocumentAudit("document_uploaded_local", res.docId, profile.name, {
        fileName: savedFileRef.name,
      })
      pwToast.success(
        res.queuedOffline
          ? `Saved to ${res.relativePath} — details will sync once online`
          : `Saved to ${res.relativePath}`
      )
      setDocModalDirty(false)
      setShowDocModal(false)
      setFulfillingDoc(null)
      setSelectedFile(null)
      loadStudentBundle()

      // Immediately open preview so the saved document can be viewed right away
      setPreviewDoc({
        id: res.docId,
        studentId,
        studentName: student?.name || "Student",
        documentType: docTitle.trim() || docCategory,
        category: docCategory,
        categoryDb,
        fileName: savedFileRef.name,
        fileSizeKb: Math.max(1, Math.round(savedFileRef.size / 1024)),
        fileSize: `${Math.max(1, Math.round(savedFileRef.size / 1024))} KB`,
        mimeType: savedFileRef.type || "application/octet-stream",
        storageMode: "local_vault",
        vaultId: null,
        vaultLabel: res.relativePath,
        localRelativePath: res.relativePath,
        fileHashSha256: res.sha256,
        pendingLocalDelete: false,
        uploadDate: new Date().toISOString().split("T")[0],
        expiryDate: docExpiry || undefined,
        status: "Under Review",
        statusDb: "under_review",
        verified: false,
        notes: docNotes || undefined,
      })
      setPreviewFile(savedFileRef)
    } catch (err: unknown) {
      pwToast.error(err instanceof Error ? err.message : "Failed")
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
      pwToast.error("Failed to delete student", error.message)
      return
    }
    pwToast.success(`Student "${student.name}" deleted`)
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
      pwToast.error(error.message || "Failed to update task")
      return
    }
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status: nextCompleted ? "Completed" : "Pending" } : t
      )
    )
    pwToast.success("Task updated")
  }

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNote.trim()) return
    setSavingNote(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from("notes")
      .insert([{ content: newNote.trim(), student_id: studentId }])
      .select()
      .single()

    setSavingNote(false)
    if (error) {
      pwToast.error("Failed to save note", error.message)
      return
    }

    setNotes((prev) => [
      {
        id: data?.id || `sn-${Date.now()}`,
        author: profile.name,
        role: profile.role,
        content: newNote.trim(),
        timestamp: "Just now",
      },
      ...prev,
    ])
    setNewNote("")
    pwToast.success("Internal note saved")
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16">
        <div className="flex items-center justify-between">
          <PwSkeleton className="h-9 w-40 rounded-full" />
          <PwSkeleton className="h-9 w-56 rounded-full" />
        </div>
        <div className="rounded-[20px] border border-[var(--pw-border)] bg-[var(--pw-surface)] p-6 space-y-4">
          <div className="flex items-center gap-4">
            <PwSkeleton className="h-16 w-16 rounded-[16px]" />
            <div className="space-y-2 flex-1">
              <PwSkeleton className="h-7 w-64" />
              <PwSkeleton className="h-4 w-96 max-w-full" />
            </div>
          </div>
          <PwSkeleton className="h-3 w-full" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <PwSkeleton className="h-48 rounded-[18px]" />
          <PwSkeleton className="h-48 rounded-[18px]" />
        </div>
      </div>
    )
  }

  if (fetchError) {
    return (
      <div className="flex flex-col gap-4 max-w-7xl mx-auto pb-16">
        <PwButton variant="secondary" size="sm" asChild className="w-fit">
          <Link href="/students">
            <ArrowLeft className="h-4 w-4" /> Back to Students
          </Link>
        </PwButton>
        <PwErrorState
          title="Could not load student profile"
          message={fetchError}
          onRetry={loadStudentBundle}
        />
      </div>
    )
  }

  if (notFound || !student) {
    return (
      <div className="max-w-7xl mx-auto pb-16">
        <PwEmptyState
          icon={GraduationCap}
          title="Student Not Found"
          description="This student record does not exist or has been removed."
          actionLabel="Back to Students"
          onAction={() => router.push("/students")}
        />
      </div>
    )
  }

  const tabItems = [
    { value: "overview", label: "Overview" },
    { value: "applications", label: "Applications", count: studentApps.length },
    { value: "documents", label: "Documents", count: docs.length },
    { value: "tasks", label: "Tasks", count: tasks.length },
    { value: "appointments", label: "Appointments", count: studentAppts.length },
    { value: "notes", label: "Notes", count: notes.length },
    { value: "payments", label: "Payments", count: studentPayments.length },
    { value: "activity", label: "Activity" },
  ]

  const digits = student.phone.replace(/[^0-9]/g, "")

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <PwButton variant="secondary" size="sm" asChild>
            <Link href="/students">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Students
            </Link>
          </PwButton>
          <span className="inline-flex items-center rounded-full border border-[var(--pw-border)] bg-[var(--pw-surface)] px-3 py-1 text-[12px] font-semibold text-[var(--pw-ink)] tabular-nums">
            {student.studentCode}
          </span>
          {student.createdAt && (
            <span className="text-[12px] text-[var(--pw-ink-muted)] hidden sm:inline tabular-nums">
              Enrolled since {student.createdAt}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <PwButton variant="secondary" size="sm" onClick={openEditModal}>
            <Pencil className="h-3.5 w-3.5" /> Edit Student
          </PwButton>
          <PwButton variant="danger" size="sm" onClick={handleDeleteStudent}>
            <Trash2 className="h-3.5 w-3.5" /> Delete Student
          </PwButton>
        </div>
      </div>

      {/* Header Profile Card */}
      <div className="glass-card p-6 md:p-8">
        <div className="relative z-[3]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start md:items-center gap-4 md:gap-5">
            <div className="h-16 w-16 md:h-20 md:w-20 rounded-[20px] bg-[#E99445] border border-white/50 flex items-center justify-center font-bold text-[22px] text-white shrink-0 shadow-sm">
              {student.avatar || student.name.slice(0, 2).toUpperCase()}
            </div>

            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[24px] md:text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
                  {student.name}
                </h1>
                <PwStatusBadge status={student.status} />
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pw-canvas)] border border-[var(--pw-border)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--pw-ink-secondary)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--pw-success)]" /> Visa: {student.visaStatus}
                </span>
              </div>

              <p className="text-[13px] text-[var(--pw-ink-secondary)] flex flex-wrap items-center gap-2">
                <span>
                  Target: <strong className="text-[var(--pw-ink)] font-semibold">{student.course}</strong>
                </span>
                <span className="text-[var(--pw-border-strong)]">•</span>
                <span className="inline-flex items-center gap-1 text-[var(--pw-ink)] font-medium">
                  <Globe className="h-3.5 w-3.5 text-[var(--pw-orange-text)]" />
                  {student.destination}
                </span>
                <span className="text-[var(--pw-border-strong)]">•</span>
                <span>
                  Intake: <strong className="text-[var(--pw-ink)] font-semibold">{student.intake}</strong>
                </span>
                <span className="text-[var(--pw-border-strong)]">•</span>
                <span>
                  Counsellor: <strong className="text-[var(--pw-ink)] font-semibold">{student.counsellor}</strong>
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {student.phone && (
              <>
                <PwButton variant="secondary" size="sm" asChild>
                  <a href={`tel:${student.phone}`}>
                    <Phone className="h-3.5 w-3.5" /> Call
                  </a>
                </PwButton>
                <a
                  href={`https://wa.me/${digits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full text-[13px] font-medium bg-[var(--pw-success-subtle)] text-[var(--pw-success)] border border-[rgba(244,162,97,0.34)] hover:opacity-90 transition-opacity"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              </>
            )}
            {student.email && (
              <PwButton variant="secondary" size="sm" asChild>
                <a href={`mailto:${student.email}`}>
                  <Mail className="h-3.5 w-3.5" /> Email
                </a>
              </PwButton>
            )}
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-[var(--pw-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <span className="text-[12px] font-medium text-[var(--pw-ink-secondary)] whitespace-nowrap">
              Documents Verified
            </span>
            <div className="flex-1 bg-[#8F8270]/18 h-2.5 rounded-full overflow-hidden border border-[#8F8270]/20">
              <div
                className="bg-[#59AD58] h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, student.documentProgress))}%` }}
              />
            </div>
            <span className="text-[13px] font-bold text-[var(--pw-success)] tabular-nums">
              {student.documentProgress}%
            </span>
          </div>

          <div className="flex items-center gap-6 text-[13px] tabular-nums">
            <div>
              <span className="text-[var(--pw-ink-muted)]">Total Paid: </span>
              <strong className="text-[var(--pw-ink)] font-bold">
                ₹{student.totalPaid.toLocaleString("en-IN")}
              </strong>
            </div>
            <div>
              <span className="text-[var(--pw-ink-muted)]">Balance Due: </span>
              <strong
                className={
                  student.balanceDue > 0
                    ? "text-[var(--pw-warning)] font-bold"
                    : "text-[var(--pw-success)] font-bold"
                }
              >
                ₹{student.balanceDue.toLocaleString("en-IN")}
              </strong>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="overflow-x-auto pb-1">
        <PwTabs
          ariaLabel="Student profile sections"
          items={tabItems}
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as DetailTab)}
        />
      </div>

      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="glass-panel overflow-hidden">
            <div className="relative z-[3]">
            <div className="px-6 py-4 border-b border-[#8F8270]/20">
              <h3 className="font-display text-[15px] font-bold text-[#33312E] flex items-center gap-2">
                <Globe className="h-4 w-4 text-[#E99445]" /> Personal &amp; Identification
              </h3>
            </div>
            <div className="p-6 grid grid-cols-2 gap-5 text-[13px]">
              <div>
                <p className="text-[var(--pw-ink-muted)] text-[11px] font-medium mb-1">Passport Number</p>
                <p className="font-semibold text-[var(--pw-ink)] tabular-nums">{student.passportNumber}</p>
              </div>
              <div>
                <p className="text-[var(--pw-ink-muted)] text-[11px] font-medium mb-1">Date of Birth</p>
                <p className="font-medium text-[var(--pw-ink)] tabular-nums">{student.dob}</p>
              </div>
              <div>
                <p className="text-[var(--pw-ink-muted)] text-[11px] font-medium mb-1">City &amp; Country</p>
                <p className="font-medium text-[var(--pw-ink)]">
                  {student.city}, {student.country}
                </p>
              </div>
              <div>
                <p className="text-[var(--pw-ink-muted)] text-[11px] font-medium mb-1">Enrolled Since</p>
                <p className="font-medium text-[var(--pw-ink)] tabular-nums">{student.createdAt || "—"}</p>
              </div>
            </div>
            </div>
          </div>

          <div className="glass-panel overflow-hidden">
            <div className="relative z-[3]">
            <div className="px-6 py-4 border-b border-[#8F8270]/20">
              <h3 className="font-display text-[15px] font-bold text-[#33312E] flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#59AD58]" /> Academic &amp; English Scores
              </h3>
            </div>
            <div className="p-6 grid grid-cols-2 gap-5 text-[13px]">
              <div>
                <p className="text-[var(--pw-ink-muted)] text-[11px] font-medium mb-1">Qualification</p>
                <p className="font-semibold text-[var(--pw-ink)]">{student.highestQualification}</p>
              </div>
              <div>
                <p className="text-[var(--pw-ink-muted)] text-[11px] font-medium mb-1">Institution</p>
                <p className="font-medium text-[var(--pw-ink)]">{student.institution}</p>
              </div>
              <div>
                <p className="text-[var(--pw-ink-muted)] text-[11px] font-medium mb-1">Academic Score</p>
                <p className="font-bold text-[var(--pw-success)] tabular-nums">{student.gpaOrPercentage}</p>
              </div>
              <div>
                <p className="text-[var(--pw-ink-muted)] text-[11px] font-medium mb-1">English Score</p>
                <p className="font-bold text-[var(--pw-orange-text)] tabular-nums">{student.englishScore}</p>
              </div>
            </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "applications" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[16px] font-semibold text-[var(--pw-ink)]">
              University Applications ({studentApps.length})
            </h3>
            <PwButton variant="secondary" size="sm" asChild>
              <Link href="/applications">View Pipeline</Link>
            </PwButton>
          </div>
          {studentApps.length === 0 ? (
            <PwEmptyState
              icon={FileText}
              title="No applications linked yet"
              description="Create an application for this student from Applications or the top bar New menu."
            />
          ) : (
            <div className="grid gap-3">
              {studentApps.map((app) => (
                <div
                  key={app.id}
                  className="pw-liquid-card p-5"
                >
                  <div className="relative z-[3]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-[15px] font-bold text-[var(--pw-ink)]">{app.university}</h4>
                        <PwStatusBadge status={app.status} />
                      </div>
                      <p className="text-[13px] text-[var(--pw-ink-secondary)]">
                        {app.course} • {app.country} • Intake:{" "}
                        <strong className="text-[var(--pw-ink)]">{app.intake}</strong>
                      </p>
                      <p className="text-[12px] text-[var(--pw-ink-muted)] tabular-nums">
                        Ref: {app.applicationCode} • Tuition: {app.fees} • Deadline: {app.deadline}
                      </p>
                    </div>
                    <PwButton variant="secondary" size="sm" asChild>
                      <Link href={`/applications/${app.id}`}>
                        Open <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </PwButton>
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
              <h3 className="text-[16px] font-semibold text-[var(--pw-ink)]">
                Student Documents ({docs.length})
              </h3>
              <p className="text-[12px] text-[var(--pw-ink-muted)]">
                Raw files stay on your laptop SSD; metadata syncs across devices.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <PwButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  setDocModalMode("request")
                  setFulfillingDoc(null)
                  setDocTitle("")
                  setDocExpiry("")
                  setDocNotes("")
                  setDocModalError(null)
                  setDocModalDirty(false)
                  setShowDocModal(true)
                }}
              >
                <FilePlus2 className="h-3.5 w-3.5 text-[var(--pw-warning)]" /> Request Doc
              </PwButton>
              {vaultStatus !== "unsupported" && (
                <PwButton
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setDocModalMode("upload")
                    setFulfillingDoc(null)
                    setDocTitle("")
                    setDocExpiry("")
                    setDocNotes("")
                    setSelectedFile(null)
                    setDocModalError(null)
                    setDocModalDirty(false)
                    setShowDocModal(true)
                  }}
                >
                  <Upload className="h-3.5 w-3.5" /> Save to Local Vault
                </PwButton>
              )}
            </div>
          </div>

          {docs.length === 0 ? (
            <PwEmptyState
              icon={FileText}
              title="No documents yet"
              description={`No documents uploaded or requested for ${student.name} yet.`}
            />
          ) : (
            <div className="grid gap-3">
              {docs.map((doc) => {
                const readable = canReadDocLocally(doc)
                return (
                  <div
                    key={doc.id}
                    className="rounded-[18px] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)] p-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="h-10 w-10 rounded-[12px] bg-[var(--pw-orange-subtle)] border border-[var(--pw-orange)]/20 flex items-center justify-center text-[var(--pw-orange-text)] shrink-0">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-[var(--pw-ink)] truncate">
                            {doc.fileName}
                          </p>
                          <p className="text-[12px] text-[var(--pw-ink-muted)]">
                            {doc.category} • {doc.fileSize} • {doc.uploadDate}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            {doc.storageMode === "requested" ? (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--pw-warning-subtle)] text-[var(--pw-warning)] border border-[var(--pw-border)]">
                                Pending Local Upload
                              </span>
                            ) : readable ? (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[var(--pw-success-subtle)] text-[var(--pw-success)] border border-[#BCE3CD]">
                                <HardDrive className="h-3 w-3" /> Ready on This Laptop
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[var(--pw-canvas)] text-[var(--pw-ink-secondary)] border border-[var(--pw-border)]">
                                <Lock className="h-3 w-3 text-[var(--pw-warning)]" />{" "}
                                {doc.vaultLabel || "Laptop Only"}
                              </span>
                            )}
                            {doc.notes && (
                              <span className="text-[11px] text-[var(--pw-ink-secondary)] italic">
                                {doc.notes}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <PwStatusBadge status={doc.status} />
                        {doc.storageMode === "requested" && vaultStatus !== "unsupported" ? (
                          <PwButton
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setDocModalMode("upload")
                              setFulfillingDoc(doc)
                              setDocCategory(doc.category)
                              setDocTitle(doc.documentType)
                              setSelectedFile(null)
                              setDocModalError(null)
                              setDocModalDirty(false)
                              setShowDocModal(true)
                            }}
                          >
                            <Upload className="h-3.5 w-3.5" /> Attach
                          </PwButton>
                        ) : (
                          <PwButton
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenPreview(doc)}
                          >
                            <Eye className="h-3.5 w-3.5" /> {readable ? "Open" : "Info"}
                          </PwButton>
                        )}
                        {readable && (
                          <PwButton
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDownloadLocal(doc)}
                            aria-label={`Download ${doc.fileName}`}
                          >
                            <Download className="h-4 w-4" />
                          </PwButton>
                        )}
                        {!doc.verified && doc.storageMode === "local_vault" && (
                          <PwButton
                            size="sm"
                            variant="primary"
                            onClick={() => handleVerifyDoc(doc)}
                          >
                            Verify &amp; Approve
                          </PwButton>
                        )}
                        <PwButton
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDeleteDoc(doc)}
                          aria-label={`Delete ${doc.fileName}`}
                        >
                          <Trash2 className="h-4 w-4 text-[var(--pw-danger)]" />
                        </PwButton>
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
          <h3 className="text-[16px] font-semibold text-[var(--pw-ink)]">Assigned Tasks &amp; Follow-ups</h3>
          {tasks.length === 0 ? (
            <PwEmptyState
              icon={CheckCircle2}
              title="No tasks assigned"
              description="No tasks assigned to this student yet."
            />
          ) : (
            <div className="space-y-2.5">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="rounded-[16px] border border-[var(--pw-border)] bg-[var(--pw-surface)] p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(t.id)}
                      aria-label={`Toggle task ${t.title}`}
                      className={`h-5 w-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        t.status === "Completed"
                          ? "bg-[#E99445] border-[#E99445] text-white"
                          : "border-[#8F8270]/40 bg-white/60"
                      }`}
                    >
                      {t.status === "Completed" && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-[14px] font-semibold ${
                          t.status === "Completed"
                            ? "line-through text-[var(--pw-ink-muted)]"
                            : "text-[var(--pw-ink)]"
                        }`}
                      >
                        {t.title}
                      </p>
                      <p className="text-[12px] text-[var(--pw-ink-muted)] mt-0.5 tabular-nums">
                        {t.dueDate ? `Due: ${new Date(t.dueDate).toLocaleDateString("en-IN")}` : "No due date"} •
                        Assigned: {t.assignedStaff}
                      </p>
                    </div>
                  </div>
                  <PwStatusBadge status={t.priority} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "appointments" && (
        <div className="space-y-4">
          <h3 className="text-[16px] font-semibold text-[var(--pw-ink)]">Counselling Appointments</h3>
          {studentAppts.length === 0 ? (
            <PwEmptyState
              icon={Calendar}
              title="No appointments scheduled"
              description="No appointments scheduled for this student."
            />
          ) : (
            <div className="grid gap-3">
              {studentAppts.map((apt) => (
                <div
                  key={apt.id}
                  className="rounded-[16px] border border-[var(--pw-border)] bg-[var(--pw-surface)] p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-[14px] font-bold text-[var(--pw-ink)]">{apt.type}</p>
                    <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5 tabular-nums">
                      {apt.date} at {apt.time} ({apt.mode}) with {apt.counsellor}
                    </p>
                    {apt.notes && (
                      <p className="text-[12px] text-[var(--pw-ink-muted)] italic mt-1">
                        &ldquo;{apt.notes}&rdquo;
                      </p>
                    )}
                  </div>
                  <PwStatusBadge status={apt.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "notes" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddNote}
            className="rounded-[18px] border border-[var(--pw-border)] bg-[var(--pw-surface)] p-5 space-y-3"
          >
            <PwTextarea
              label="Internal Note"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Write a confidential note on this student profile..."
              rows={3}
            />
            <div className="flex justify-end">
              <PwButton type="submit" variant="primary" size="sm" loading={savingNote}>
                <Send className="h-3.5 w-3.5" /> Post Note
              </PwButton>
            </div>
          </form>

          {notes.length === 0 ? (
            <PwEmptyState
              icon={FileText}
              title="No notes yet"
              description="Add the first internal counselling note above."
            />
          ) : (
            <div className="space-y-3">
              {notes.map((n) => (
                <div
                  key={n.id}
                  className="rounded-[16px] border border-[var(--pw-border)] bg-[var(--pw-surface)] p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[var(--pw-ink)]">
                      {n.author} ({n.role})
                    </span>
                    <span className="text-[11px] text-[var(--pw-ink-muted)] tabular-nums">{n.timestamp}</span>
                  </div>
                  <p className="text-[13px] text-[var(--pw-ink-secondary)] whitespace-pre-wrap leading-relaxed">
                    {n.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "payments" && (
        <div className="space-y-4">
          <h3 className="text-[16px] font-semibold text-[var(--pw-ink)]">Invoices &amp; Payment Records</h3>
          {studentPayments.length === 0 ? (
            <PwEmptyState
              icon={FileText}
              title="No payment records"
              description="No payment records recorded for this student yet."
            />
          ) : (
            <div className="grid gap-3">
              {studentPayments.map((p) => (
                <div
                  key={p.id}
                  className="rounded-[16px] border border-[var(--pw-border)] bg-[var(--pw-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums text-[12px] font-semibold text-[var(--pw-ink)]">
                        {p.invoiceRef}
                      </span>
                      <PwStatusBadge status={p.status} />
                    </div>
                    <p className="text-[14px] font-semibold text-[var(--pw-ink)]">{p.service}</p>
                    <p className="text-[12px] text-[var(--pw-ink-muted)]">
                      Paid via {p.method} on {p.paymentDate || "—"}
                    </p>
                  </div>
                  <div className="sm:text-right tabular-nums">
                    <p className="text-[16px] font-bold text-[var(--pw-ink)]">
                      ₹{p.amountPaid.toLocaleString("en-IN")} / ₹{p.amount.toLocaleString("en-IN")}
                    </p>
                    {p.remaining > 0 && (
                      <p className="text-[12px] text-[var(--pw-warning)] font-semibold">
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
          <h3 className="text-[16px] font-semibold text-[var(--pw-ink)]">Audit Activity History</h3>
          {activityLogs.length === 0 ? (
            <PwEmptyState
              icon={Clock}
              title="No activity logs yet"
              description="Recent actions will appear here automatically."
            />
          ) : (
            <div className="space-y-2.5">
              {activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-3 p-4 rounded-[16px] bg-[var(--pw-surface)] border border-[var(--pw-border)] text-[13px]"
                >
                  <Clock className="h-4 w-4 text-[var(--pw-ink-muted)] mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[var(--pw-ink-secondary)]">
                      <strong className="text-[var(--pw-ink)]">{log.actor}</strong> {log.action}
                    </p>
                    <span className="text-[11px] text-[var(--pw-ink-muted)] tabular-nums">{log.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Edit Student Modal */}
      <PwModal
        open={editOpen}
        onOpenChange={(open) => {
          if (!open && editDirty && !window.confirm("Discard unsaved student changes?")) return
          setEditOpen(open)
        }}
        title="Edit Student Profile"
        description={`Updating record for ${student.studentCode}`}
        size="lg"
      >
        <form noValidate onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="First Name *"
              value={editForm.firstName}
              onChange={(e) => updateEditField("firstName", e.target.value)}
              error={editErrors.firstName}
            />
            <PwInput
              label="Last Name *"
              value={editForm.lastName}
              onChange={(e) => updateEditField("lastName", e.target.value)}
              error={editErrors.lastName}
            />
            <PwInput
              label="Email"
              type="email"
              value={editForm.email}
              onChange={(e) => updateEditField("email", e.target.value)}
              error={editErrors.email}
            />
            <PwInput
              label="Phone"
              value={editForm.phone}
              onChange={(e) => updateEditField("phone", e.target.value)}
            />
            <PwInput
              label="City"
              value={editForm.city}
              onChange={(e) => updateEditField("city", e.target.value)}
            />
            <PwInput
              label="Country"
              value={editForm.country}
              onChange={(e) => updateEditField("country", e.target.value)}
            />
            <PwInput
              label="Passport Number"
              value={editForm.passportNumber}
              onChange={(e) => updateEditField("passportNumber", e.target.value)}
            />
            <PwInput
              label="Date of Birth"
              type="date"
              value={editForm.dob}
              onChange={(e) => updateEditField("dob", e.target.value)}
            />
            <PwInput
              label="Highest Qualification"
              value={editForm.gradeLevel}
              onChange={(e) => updateEditField("gradeLevel", e.target.value)}
            />
            <PwInput
              label="Current Institution"
              value={editForm.currentInstitution}
              onChange={(e) => updateEditField("currentInstitution", e.target.value)}
            />
            <PwInput
              label="Academic Score / GPA"
              value={editForm.academicScore}
              onChange={(e) => updateEditField("academicScore", e.target.value)}
            />
            <PwInput
              label="English Test Score"
              value={editForm.englishScore}
              onChange={(e) => updateEditField("englishScore", e.target.value)}
            />
            <PwInput
              label="Target Destination"
              value={editForm.targetCountry}
              onChange={(e) => updateEditField("targetCountry", e.target.value)}
            />
            <PwInput
              label="Target Intake"
              value={editForm.targetIntake}
              onChange={(e) => updateEditField("targetIntake", e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="Target Course / Career Goals"
              value={editForm.careerGoals}
              onChange={(e) => updateEditField("careerGoals", e.target.value)}
            />
            <PwSelect
              label="Student Stage"
              value={editForm.status}
              onChange={(e) => updateEditField("status", e.target.value)}
            >
              <option value="active">Application</option>
              <option value="enrolled">Enrolled</option>
              <option value="pre_departure">Visa Processing</option>
              <option value="visa_approved">Visa Approved</option>
              <option value="alumni">Completed</option>
              <option value="inactive">Lost</option>
            </PwSelect>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => {
                if (editDirty && !window.confirm("Discard unsaved student changes?")) return
                setEditDirty(false)
                setEditOpen(false)
              }}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" loading={savingEdit}>
              Save Changes
            </PwButton>
          </div>
        </form>
      </PwModal>

      {/* Local Vault Document Modal */}
      <PwModal
        open={showDocModal}
        onOpenChange={(open) => {
          if (!open && docModalDirty && !window.confirm("Discard unsaved document changes?")) return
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
        size="md"
      >
        <form noValidate onSubmit={handleDocModalSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwSelect
              label="Category"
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
            </PwSelect>

            <div className="space-y-1.5">
              <label
                htmlFor="sd-doc-expiry"
                className="block text-[13px] font-medium text-[var(--pw-ink)]"
              >
                Expiry date
              </label>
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

          <PwInput
            label="Document title"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value)
              setDocModalDirty(true)
            }}
            placeholder="e.g. Passport Front & Back"
          />

          {docModalMode === "upload" && (
            <PwInput
              label="File *"
              type="file"
              error={docModalError || undefined}
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] || null)
                setDocModalDirty(true)
                setDocModalError(null)
              }}
            />
          )}

          <PwTextarea
            label="Notes"
            rows={3}
            value={docNotes}
            onChange={(e) => {
              setDocNotes(e.target.value)
              setDocModalDirty(true)
            }}
            placeholder="Optional verification notes"
          />

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => {
                if (docModalDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setDocModalDirty(false)
                setShowDocModal(false)
              }}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" loading={submittingDoc}>
              {docModalMode === "upload" ? "Save Locally" : "Send Request"}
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
        onDownloadLocal={previewDoc ? () => handleDownloadLocal(previewDoc, previewFile) : undefined}
      />
    </div>
  )
}
