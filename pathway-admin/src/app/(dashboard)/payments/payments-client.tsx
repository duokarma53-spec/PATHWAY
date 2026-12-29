"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  IndianRupee,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wallet,
} from "lucide-react"
import {
  InvoicePdfModal,
  type InvoicePreviewData,
} from "@/components/payments/invoice-pdf-modal"
import type { PaymentRecord } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { triggerRemotePush } from "@/lib/notifications/push-service"
import {
  getCachedAuthUser,
  getCachedQuery,
  invalidateCachePrefix,
  setCachedQuery,
} from "@/lib/cache/crm-cache"
import {
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import { formatIstDate, toIstDateKey } from "@/lib/date-time"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwStatCard,
  PwStatCardSkeleton,
  PwStatusBadge,
  PwTableSkeleton,
  pwToast,
} from "@/components/design-system"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbPayment(row: any): InvoicePreviewData {
  const amt = Number(row.total_amount || 0)
  const paid = Number(row.paid_amount || 0)
  const studentName = row.students
    ? `${row.students.first_name || ""} ${row.students.last_name || ""}`.trim()
    : "Unlinked (Legacy Row)"
  return {
    id: row.id,
    invoiceRef: row.invoice_ref || `INV-${String(row.id).slice(0, 6).toUpperCase()}`,
    studentId: row.student_id || "",
    studentName,
    studentEmail: row.students?.email || "",
    studentPhone: row.students?.phone || "",
    service: row.service_description || "Consultancy Advisory",
    amount: amt,
    amountPaid: paid,
    remaining: Math.max(0, amt - paid),
    paymentDate: row.payment_date || "",
    method: (row.payment_method as PaymentRecord["method"]) || "Bank Transfer",
    status:
      row.status === "paid"
        ? "Paid"
        : row.status === "partial"
        ? "Partial"
        : row.status === "overdue"
        ? "Overdue"
        : "Pending",
  }
}

interface StudentOption {
  id: string
  name: string
}

interface PaymentFormState {
  id?: string
  invoiceRef?: string
  studentId: string
  service: string
  amount: string
  amountPaid: string
  method: PaymentRecord["method"]
  status: PaymentRecord["status"]
  paymentDate: string
}

interface PendingConfirmAction {
  title: string
  summary: string
  details: string[]
  confirmLabel: string
  variant?: "primary" | "danger"
  onConfirm: () => Promise<void>
}

const EMPTY_FORM: PaymentFormState = {
  studentId: "",
  service: "",
  amount: "",
  amountPaid: "",
  method: "Bank Transfer",
  status: "Pending",
  paymentDate: toIstDateKey(new Date()),
}

type PaymentSortKey =
  | "invoiceRef"
  | "studentName"
  | "service"
  | "amount"
  | "amountPaid"
  | "remaining"
  | "paymentDate"
  | "status"

const PAGE_SIZE = 25

const PAYMENT_LIST_COLUMNS =
  "id, invoice_ref, student_id, service_description, total_amount, paid_amount, payment_method, payment_date, status, created_at, students(first_name, last_name, email, phone)"

export function PaymentsClientView() {
  const searchParams = useSearchParams()
  const [payments, setPayments] = React.useState<InvoicePreviewData[]>([])
  const [students, setStudents] = React.useState<StudentOption[]>([])
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)

  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [sort, setSort] = React.useState<SortState<PaymentSortKey>>({
    key: "paymentDate",
    direction: "desc",
  })
  const [page, setPage] = React.useState(1)

  // Add / Edit Invoice Modal
  const [formOpen, setFormOpen] = React.useState(false)
  const [formState, setFormState] = React.useState<PaymentFormState>(EMPTY_FORM)
  const [payErrors, setPayErrors] = React.useState<Record<string, string>>({})
  const [payDirty, setPayDirty] = React.useState(false)
  const [savingPay, setSavingPay] = React.useState(false)

  // Confirmation Modal for any change to an existing payment record
  const [pendingConfirm, setPendingConfirm] = React.useState<PendingConfirmAction | null>(null)
  const [confirmBusy, setConfirmBusy] = React.useState(false)

  // Official Branded Invoice PDF Modal
  const [invoicePreview, setInvoicePreview] = React.useState<InvoicePreviewData | null>(null)

  // Quick Update Dues / Record Payment Modal
  const [duesTarget, setDuesTarget] = React.useState<InvoicePreviewData | null>(null)
  const [duesAmountInput, setDuesAmountInput] = React.useState("")
  const [duesMethod, setDuesMethod] = React.useState<PaymentRecord["method"]>("UPI / Card")
  const [duesDate, setDuesDate] = React.useState(toIstDateKey(new Date()))
  const [duesError, setDuesError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const loadStudentOptions = React.useCallback(async () => {
    if (students.length > 0) return
    const supabase = createClient()
    const { data } = await supabase
      .from("students")
      .select("id, first_name, last_name")
      .order("first_name", { ascending: true })
      .limit(500)
    if (data) {
      setStudents(
        data.map((s) => ({
          id: s.id,
          name: `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student",
        }))
      )
    }
  }, [students.length])

  const fetchPayments = React.useCallback(async (force = false) => {
    setFetchError(null)
    try {
      const user = await getCachedAuthUser()
      if (!force) {
        const cached = getCachedQuery<PaymentRecord[]>("payments:list")
        if (cached) {
          setPayments(cached.data)
          setLoading(false)
          if (!cached.isStale) return
        }
      }

      const supabase = createClient()
      const payRes = await supabase
        .from("payments")
        .select(PAYMENT_LIST_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(300)

      if (payRes.error) {
        setFetchError(payRes.error.message)
        return
      }
      if (payRes.data) {
        const mapped = payRes.data.map(mapDbPayment)
        setPayments(mapped)
        if (user?.id) {
          setCachedQuery("payments:list", mapped, user.id)
        }
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load payments")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchPayments()
    const supabase = createClient()
    const refresh = () => {
      invalidateCachePrefix("payments:")
      invalidateCachePrefix("today:")
      fetchPayments(true)
    }
    const channel = supabase
      .channel("payments-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, refresh)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchPayments])

  React.useEffect(() => {
    setPage(1)
  }, [debouncedSearch, statusFilter, sort])

  const hasActiveFilters = search !== "" || statusFilter !== "ALL"
  const clearFilters = () => {
    setSearch("")
    setDebouncedSearch("")
    setStatusFilter("ALL")
  }

  const filteredPayments = React.useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim()
    const list = payments.filter((p) => {
      const matchSearch =
        !q ||
        p.studentName.toLowerCase().includes(q) ||
        p.invoiceRef.toLowerCase().includes(q) ||
        p.service.toLowerCase().includes(q)
      const matchStatus = statusFilter === "ALL" || p.status === statusFilter
      return matchSearch && matchStatus
    })

    const mult = sort.direction === "asc" ? 1 : -1
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "invoiceRef":
          return a.invoiceRef.localeCompare(b.invoiceRef) * mult
        case "studentName":
          return a.studentName.localeCompare(b.studentName) * mult
        case "service":
          return a.service.localeCompare(b.service) * mult
        case "amount":
          return (a.amount - b.amount) * mult
        case "amountPaid":
          return (a.amountPaid - b.amountPaid) * mult
        case "remaining":
          return (a.remaining - b.remaining) * mult
        case "paymentDate":
          return a.paymentDate.localeCompare(b.paymentDate) * mult
        case "status":
          return a.status.localeCompare(b.status) * mult
        default:
          return 0
      }
    })
  }, [payments, debouncedSearch, statusFilter, sort])

  const pagedPayments = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredPayments.slice(start, start + PAGE_SIZE)
  }, [filteredPayments, page])

  // Real financial totals
  const totalBilled = payments.reduce((acc, p) => acc + p.amount, 0)
  const totalPaid = payments.reduce((acc, p) => acc + p.amountPaid, 0)
  const totalDue = payments.reduce((acc, p) => acc + p.remaining, 0)
  const overdueRecords = payments.filter((p) => p.status === "Overdue")
  const totalOverdueAmount = overdueRecords.reduce((acc, p) => acc + p.remaining, 0)
  const unlinkedPayments = React.useMemo(() => payments.filter((p) => !p.studentId), [payments])

  const openCreateModal = React.useCallback(() => {
    void loadStudentOptions()
    setFormState({ ...EMPTY_FORM, paymentDate: toIstDateKey(new Date()) })
    setPayErrors({})
    setPayDirty(false)
    setFormOpen(true)
  }, [loadStudentOptions])

  React.useEffect(() => {
    if (searchParams.get("new") === "1") {
      openCreateModal()
    }
  }, [searchParams, openCreateModal])

  const openEditModal = (p: PaymentRecord) => {
    void loadStudentOptions()
    setFormState({
      id: p.id,
      invoiceRef: p.invoiceRef,
      studentId: p.studentId,
      service: p.service,
      amount: String(p.amount),
      amountPaid: String(p.amountPaid),
      method: p.method,
      status: p.status,
      paymentDate: p.paymentDate || toIstDateKey(new Date()),
    })
    setPayErrors({})
    setPayDirty(false)
    setFormOpen(true)
  }

  const updateField = <K extends keyof PaymentFormState>(key: K, value: PaymentFormState[K]) => {
    setFormState((prev) => ({ ...prev, [key]: value }))
    setPayDirty(true)
    if (payErrors[key]) {
      setPayErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    }
  }

  const runConfirmedAction = async () => {
    if (!pendingConfirm) return
    setConfirmBusy(true)
    try {
      await pendingConfirm.onConfirm()
      setPendingConfirm(null)
    } finally {
      setConfirmBusy(false)
    }
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    const amt = Number(formState.amount)
    const paid = Number(formState.amountPaid || 0)

    if (!formState.studentId) nextErrors.studentId = "Please select a student for this invoice."
    if (!formState.amount || Number.isNaN(amt) || amt <= 0) {
      nextErrors.amount = "Enter a valid total amount greater than 0."
    }
    if (Number.isNaN(paid) || paid < 0) {
      nextErrors.amountPaid = "Paid amount cannot be negative."
    } else if (!Number.isNaN(amt) && amt > 0 && paid > amt) {
      nextErrors.amountPaid = "Paid amount cannot exceed total invoice amount."
    }

    if (Object.keys(nextErrors).length > 0) {
      setPayErrors(nextErrors)
      return
    }

    setPayErrors({})

    if (formState.id) {
      // Editing an existing payment record ALWAYS asks for explicit confirmation first
      const existing = payments.find((p) => p.id === formState.id)
      const nextStatusDb =
        formState.status === "Overdue" && paid < amt
          ? "overdue"
          : paid >= amt
          ? "paid"
          : paid > 0
          ? "partial"
          : "pending"

      const studentObj = students.find((s) => s.id === formState.studentId)
      const details: string[] = [
        `Student: ${studentObj?.name || existing?.studentName || "—"}`,
        `Total Amount: ₹${(existing?.amount ?? amt).toLocaleString("en-IN")} → ₹${amt.toLocaleString("en-IN")}`,
        `Amount Paid: ₹${(existing?.amountPaid ?? 0).toLocaleString("en-IN")} → ₹${paid.toLocaleString("en-IN")}`,
        `Status: ${existing?.status || "—"} → ${
          nextStatusDb === "paid"
            ? "Paid"
            : nextStatusDb === "partial"
            ? "Partial"
            : nextStatusDb === "overdue"
            ? "Overdue"
            : "Pending"
        }`,
      ]

      setPendingConfirm({
        title: `Confirm Changes to ${formState.invoiceRef || "Payment Record"}`,
        summary: "Updating a financial record immediately affects totals and balance due.",
        details,
        confirmLabel: "Confirm & Save Changes",
        variant: "primary",
        onConfirm: async () => {
          const supabase = createClient()
          const { data, error } = await supabase
            .from("payments")
            .update({
              student_id: formState.studentId,
              service_description: formState.service.trim() || "Consultancy Advisory",
              total_amount: amt,
              paid_amount: paid,
              payment_method: formState.method,
              payment_date: formState.paymentDate || toIstDateKey(new Date()),
              status: nextStatusDb,
              updated_at: new Date().toISOString(),
            })
            .eq("id", formState.id!)
            .select("*, students(first_name, last_name)")
            .single()

          if (error || !data) {
            pwToast.error("Failed to update payment record", error?.message)
            return
          }
          const updated = mapDbPayment(data)
          setPayments((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
          setPayDirty(false)
          setFormOpen(false)
          pwToast.success(`Updated invoice ${updated.invoiceRef}`)
        },
      })
      return
    }

    // Creating a new invoice
    setSavingPay(true)
    const invoiceRef = "INV-2026-" + Math.floor(1000 + Math.random() * 9000)
    const statusDb = paid >= amt ? "paid" : paid > 0 ? "partial" : "pending"

    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("payments")
        .insert([
          {
            invoice_ref: invoiceRef,
            student_id: formState.studentId,
            service_description: formState.service.trim() || "Consultancy Advisory",
            total_amount: amt,
            paid_amount: paid,
            payment_method: formState.method,
            payment_date: formState.paymentDate || toIstDateKey(new Date()),
            status: statusDb,
          },
        ])
        .select("*, students(first_name, last_name)")
        .single()

      if (error || !data) {
        pwToast.error("Failed to save invoice", error?.message)
        return
      }
      const created = mapDbPayment(data)
      setPayments((prev) => [created, ...prev])
      void triggerRemotePush({
        title: "Payment Recorded",
        body: `Invoice ${invoiceRef} — ₹${Math.round(paid || amt).toLocaleString("en-IN")}.`,
        url: "/payments",
        tag: `pay-${data.id || Date.now()}`,
      })
      setPayDirty(false)
      setFormOpen(false)
      pwToast.success(`Invoice ${invoiceRef} saved`)
    } finally {
      setSavingPay(false)
    }
  }

  const openDuesModal = (p: InvoicePreviewData) => {
    setDuesTarget(p)
    setDuesAmountInput(p.remaining > 0 ? String(p.remaining) : "")
    setDuesMethod(p.method || "UPI / Card")
    setDuesDate(toIstDateKey(new Date()))
    setDuesError(null)
  }

  const handleSubmitDuesUpdate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!duesTarget) return
    const received = Number(duesAmountInput)
    if (!duesAmountInput || Number.isNaN(received) || received <= 0) {
      setDuesError("Enter a valid payment amount greater than ₹0.")
      return
    }
    if (received > duesTarget.remaining) {
      setDuesError(
        `Amount cannot exceed pending balance of ₹${duesTarget.remaining.toLocaleString("en-IN")}.`
      )
      return
    }
    setDuesError(null)

    const newPaid = duesTarget.amountPaid + received
    const newRemaining = Math.max(0, duesTarget.amount - newPaid)
    const newStatusDb = newRemaining === 0 ? "paid" : "partial"
    const newStatusLabel = newRemaining === 0 ? "Paid" : "Partial"
    const targetRef = duesTarget

    setPendingConfirm({
      title: `Confirm Payment for ${targetRef.invoiceRef}`,
      summary: "This updates the paid amount and remaining due balance.",
      details: [
        `Student: ${targetRef.studentName}`,
        `Received Now: ₹${received.toLocaleString("en-IN")} (${duesMethod})`,
        `Total Paid: ₹${targetRef.amountPaid.toLocaleString("en-IN")} → ₹${newPaid.toLocaleString("en-IN")}`,
        `Pending Due: ₹${targetRef.remaining.toLocaleString("en-IN")} → ₹${newRemaining.toLocaleString("en-IN")}`,
        `Status: ${targetRef.status} → ${newStatusLabel}`,
      ],
      confirmLabel: "Confirm Payment",
      variant: "primary",
      onConfirm: async () => {
        const supabase = createClient()
        const { data, error } = await supabase
          .from("payments")
          .update({
            paid_amount: newPaid,
            payment_method: duesMethod,
            payment_date: duesDate || toIstDateKey(new Date()),
            status: newStatusDb,
            updated_at: new Date().toISOString(),
          })
          .eq("id", targetRef.id)
          .select(PAYMENT_LIST_COLUMNS)
          .single()

        if (error || !data) {
          pwToast.error("Failed to update dues", error?.message)
          return
        }
        const updated = mapDbPayment(data)
        setPayments((prev) => prev.map((row) => (row.id === updated.id ? updated : row)))
        invalidateCachePrefix("payments:")
        invalidateCachePrefix("today:")
        setDuesTarget(null)
        pwToast.success(
          newRemaining === 0
            ? `${updated.invoiceRef} marked fully Paid`
            : `Dues updated — ₹${newRemaining.toLocaleString("en-IN")} remaining`
        )
      },
    })
  }

  const requestLinkStudent = (p: PaymentRecord, studentId: string) => {
    if (!studentId) return
    const targetStudent = students.find((s) => s.id === studentId)
    setPendingConfirm({
      title: `Confirm Student Link for ${p.invoiceRef}`,
      summary: "Link this legacy payment row to an enrolled student profile.",
      details: [
        `Invoice: ${p.invoiceRef}`,
        `Amount: ₹${p.amount.toLocaleString("en-IN")}`,
        `Assign to: ${targetStudent?.name || studentId}`,
      ],
      confirmLabel: "Confirm Link",
      variant: "primary",
      onConfirm: async () => {
        const supabase = createClient()
        const { data, error } = await supabase
          .from("payments")
          .update({ student_id: studentId, updated_at: new Date().toISOString() })
          .eq("id", p.id)
          .select("*, students(first_name, last_name)")
          .single()

        if (error || !data) {
          pwToast.error("Failed to link invoice to student", error?.message)
          return
        }
        const updated = mapDbPayment(data)
        setPayments((prev) => prev.map((row) => (row.id === p.id ? updated : row)))
        pwToast.success(`Linked ${updated.invoiceRef} to ${updated.studentName}`)
      },
    })
  }

  const requestDeletePayment = (p: PaymentRecord) => {
    setPendingConfirm({
      title: `Delete Invoice ${p.invoiceRef}?`,
      summary: "This permanently removes the selected payment record.",
      details: [
        `Student: ${p.studentName}`,
        `Service: ${p.service}`,
        `Total: ₹${p.amount.toLocaleString("en-IN")} (Paid ₹${p.amountPaid.toLocaleString("en-IN")})`,
      ],
      confirmLabel: "Confirm Delete",
      variant: "danger",
      onConfirm: async () => {
        const supabase = createClient()
        const { error } = await supabase.from("payments").delete().eq("id", p.id)
        if (error) {
          pwToast.error("Failed to delete invoice", error.message)
          return
        }
        setPayments((prev) => prev.filter((row) => row.id !== p.id))
        pwToast.success(`Payment record "${p.invoiceRef}" deleted`)
      },
    })
  }

  const handleExportCSV = () => {
    const headers = [
      "Invoice Ref",
      "Student",
      "Service",
      "Total Amount",
      "Amount Paid",
      "Remaining",
      "Date",
      "Method",
      "Status",
    ]
    const rows = filteredPayments.map((p) => [
      p.invoiceRef,
      `"${p.studentName}"`,
      `"${p.service}"`,
      p.amount,
      p.amountPaid,
      p.remaining,
      p.paymentDate,
      `"${p.method}"`,
      p.status,
    ])
    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const link = document.createElement("a")
    link.setAttribute("href", encodeURI(csvContent))
    link.setAttribute("download", `pathway_finance_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    pwToast.success(`Exported ${filteredPayments.length} payment records`)
  }

  const recoveryRate = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">Payments</h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Track consultancy retainers, collected amounts, due balances, and overdue invoices.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <PwButton type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4" /> Export CSV
          </PwButton>
          <PwButton type="button" variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> Create Invoice
          </PwButton>
        </div>
      </div>

      {/* Paid, Due, and Overdue Totals */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <PwStatCard
            title="Total Paid"
            value={`₹${totalPaid.toLocaleString("en-IN")}`}
            subtitle={`${recoveryRate}% collection rate`}
            icon={CheckCircle2}
          />
          <PwStatCard
            title="Total Due"
            value={`₹${totalDue.toLocaleString("en-IN")}`}
            subtitle="Remaining balance across invoices"
            icon={Clock}
          />
          <PwStatCard
            title="Overdue Total"
            value={`₹${totalOverdueAmount.toLocaleString("en-IN")}`}
            subtitle={`${overdueRecords.length} overdue invoice${overdueRecords.length === 1 ? "" : "s"}`}
            icon={AlertTriangle}
            variant={overdueRecords.length > 0 ? "orange" : "default"}
          />
          <PwStatCard
            title="Total Invoiced"
            value={`₹${totalBilled.toLocaleString("en-IN")}`}
            subtitle={`${payments.length} total invoice${payments.length === 1 ? "" : "s"}`}
            icon={Wallet}
          />
        </div>
      )}

      {/* Legacy unlinked payments notice */}
      {unlinkedPayments.length > 0 && (
        <div className="glass-pill p-4 rounded-[20px] border border-[#D8A65E]/40 bg-[#D8A65E]/14 flex items-start gap-3 text-[13px]">
          <AlertTriangle className="h-4 w-4 text-[#B5761D] shrink-0 mt-0.5" />
          <div className="space-y-1 text-[#33312E]">
            <p className="font-semibold">
              {unlinkedPayments.length} Legacy Payment Row{unlinkedPayments.length > 1 ? "s" : ""} Need Manual Student Linking
            </p>
            <p className="text-[12px]">
              Unlinked invoices: <span className="tabular-nums font-medium">{unlinkedPayments.map((p) => p.invoiceRef).join(", ")}</span>. Select the student directly in the table below (confirmation required).
            </p>
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="glass-panel p-4">
        <div className="relative z-[3] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              aria-label="Search invoices"
              placeholder="Search invoices by student name, reference, or service..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="w-full sm:w-44">
              <PwSelect
                aria-label="Filter invoices by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Partial">Partial</option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
              </PwSelect>
            </div>
            {hasActiveFilters && (
              <PwButton type="button" variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </PwButton>
            )}
          </div>
        </div>
      </div>

      {/* Table / Loading / Empty / Error */}
      {loading ? (
        <PwTableSkeleton rows={7} columns={7} />
      ) : fetchError ? (
        <PwErrorState
          title="Could not load payment records"
          message={fetchError}
          onRetry={fetchPayments}
        />
      ) : payments.length === 0 ? (
        <PwEmptyState
          icon={Receipt}
          title="No invoices recorded yet"
          description="Create an invoice to track student consultancy retainers and balances."
          actionLabel="Create Invoice"
          onAction={openCreateModal}
        />
      ) : filteredPayments.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title="No invoices match your filters"
          description="Clear filters or search by a different student name or invoice reference."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : (
        <div className="gymos-table overflow-hidden">
          <div className="relative z-[3]">
          {/* Mobile Card List (< 768px) */}
          <div className="md:hidden divide-y divide-[#8F8270]/15">
            {pagedPayments.map((p) => (
              <div key={p.id} className="p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-semibold text-[var(--pw-ink)] break-words leading-snug">
                      {p.studentId ? p.studentName : "Unlinked Legacy Row"}
                    </p>
                    <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5 tabular-nums">
                      {p.invoiceRef} · {p.service}
                    </p>
                    <p className="text-[11.5px] text-[var(--pw-ink-muted)] mt-0.5 tabular-nums">
                      {formatIstDate(p.paymentDate)} · {p.method}
                    </p>
                  </div>
                  <PwStatusBadge status={p.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-[12px] bg-white/50 border border-[#8F8270]/15 px-3 py-2 text-[11.5px] tabular-nums">
                  <div>
                    <span className="block text-[10px] text-[var(--pw-ink-muted)]">Total</span>
                    <span className="font-semibold text-[var(--pw-ink)]">
                      ₹{p.amount.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[var(--pw-ink-muted)]">Paid</span>
                    <span className="font-semibold text-[var(--pw-success)]">
                      ₹{p.amountPaid.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[var(--pw-ink-muted)]">Due</span>
                    <span
                      className={`font-semibold ${
                        p.remaining > 0 ? "text-[var(--pw-warning)]" : "text-[var(--pw-ink-muted)]"
                      }`}
                    >
                      ₹{p.remaining.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {p.remaining > 0 && (
                      <button
                        type="button"
                        onClick={() => openDuesModal(p)}
                        className="h-9 inline-flex items-center gap-1 rounded-full bg-[#E99445] hover:bg-[#DF8633] px-3.5 text-[12px] font-semibold text-white cursor-pointer"
                      >
                        <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Update Due</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInvoicePreview(p)}
                      className="h-9 inline-flex items-center gap-1.5 rounded-full border border-[var(--pw-border)] bg-[var(--pw-surface)] px-3 text-[12px] font-medium text-[var(--pw-ink)] cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Invoice PDF</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <PwButton
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => openEditModal(p)}
                      aria-label={`Edit invoice ${p.invoiceRef}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </PwButton>
                    <PwButton
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => requestDeletePayment(p)}
                      aria-label={`Delete invoice ${p.invoiceRef}`}
                    >
                      <Trash2 className="h-4 w-4 text-[var(--pw-danger)]" />
                    </PwButton>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px] min-w-[780px] tabular-nums">
              <thead>
                <tr className="border-b border-[#8F8270]/20 text-[#77736C]">
                  <SortableHead
                    label="Invoice"
                    active={sort.key === "invoiceRef"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "invoiceRef"))}
                    className="pl-5"
                  />
                  <SortableHead
                    label="Student"
                    active={sort.key === "studentName"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "studentName"))}
                  />
                  <SortableHead
                    label="Service"
                    active={sort.key === "service"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "service"))}
                  />
                  <SortableHead
                    label="Total (₹)"
                    active={sort.key === "amount"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "amount"))}
                  />
                  <SortableHead
                    label="Paid (₹)"
                    active={sort.key === "amountPaid"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "amountPaid"))}
                  />
                  <SortableHead
                    label="Due (₹)"
                    active={sort.key === "remaining"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "remaining"))}
                  />
                  <SortableHead
                    label="Date"
                    active={sort.key === "paymentDate"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "paymentDate"))}
                  />
                  <th className="py-3 px-3 text-[12px] font-semibold text-[var(--pw-ink-muted)]">
                    Method
                  </th>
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
                {pagedPayments.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-white/45 transition-colors"
                  >
                    <td className="py-3.5 px-5 font-semibold text-[var(--pw-ink)] whitespace-nowrap">
                      {p.invoiceRef}
                    </td>

                    <td className="py-3.5 px-3 font-medium text-[var(--pw-ink)] whitespace-nowrap">
                      {p.studentId ? (
                        p.studentName
                      ) : (
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] text-[var(--pw-warning)] font-semibold">
                            Unlinked Legacy Row
                          </span>
                          <PwSelect
                            aria-label={`Link student for ${p.invoiceRef}`}
                            value=""
                            onChange={(e) => requestLinkStudent(p, e.target.value)}
                            className="h-8 text-[12px]"
                          >
                            <option value="">Manually link student...</option>
                            {students.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </PwSelect>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-[13px] text-[var(--pw-ink-secondary)]">
                      {p.service}
                    </td>

                    <td className="py-3.5 px-3 font-semibold text-[var(--pw-ink)]">
                      ₹{p.amount.toLocaleString("en-IN")}
                    </td>

                    <td className="py-3.5 px-3 font-semibold text-[var(--pw-success)]">
                      ₹{p.amountPaid.toLocaleString("en-IN")}
                    </td>

                    <td className="py-3.5 px-3 font-semibold">
                      <span
                        className={
                          p.remaining > 0 ? "text-[var(--pw-warning)]" : "text-[var(--pw-ink-muted)]"
                        }
                      >
                        ₹{p.remaining.toLocaleString("en-IN")}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap text-[12px] text-[var(--pw-ink-secondary)]">
                      {formatIstDate(p.paymentDate)}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-full border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--pw-ink-secondary)]">
                        {p.method}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <PwStatusBadge status={p.status} />
                    </td>

                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {p.remaining > 0 && (
                          <button
                            type="button"
                            onClick={() => openDuesModal(p)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#E99445]/16 hover:bg-[#E99445]/28 border border-[#E99445]/35 px-2.5 py-1 text-[11px] font-semibold text-[#9A4E10] cursor-pointer transition-colors"
                            title="Record payment or clear pending due"
                          >
                            <IndianRupee className="h-3 w-3" aria-hidden="true" />
                            <span>Update Due</span>
                          </button>
                        )}
                        <PwButton
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => setInvoicePreview(p)}
                          title="Generate Invoice PDF"
                          aria-label={`Invoice PDF for ${p.invoiceRef}`}
                        >
                          <FileText className="h-3.5 w-3.5 text-[#33312E]" />
                        </PwButton>
                        <PwButton
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditModal(p)}
                          title="Edit Invoice"
                          aria-label={`Edit invoice ${p.invoiceRef}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </PwButton>
                        <PwButton
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => requestDeletePayment(p)}
                          title="Delete Invoice"
                          aria-label={`Delete invoice ${p.invoiceRef}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--pw-danger)]" />
                        </PwButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ListPagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filteredPayments.length}
            onPageChange={setPage}
          />
          </div>
        </div>
      )}

      {/* Create / Edit Invoice Modal */}
      <PwModal
        open={formOpen}
        onOpenChange={(open) => {
          if (!open && payDirty && !window.confirm("You have unsaved changes. Discard them?")) return
          setFormOpen(open)
          if (!open) {
            setPayErrors({})
            setPayDirty(false)
          }
        }}
        title={formState.id ? `Edit ${formState.invoiceRef || "Invoice"}` : "Issue Student Fee Invoice"}
        description={
          formState.id
            ? "You will be asked to confirm changes before this record is updated."
            : "Record advisory retainers, application processing fees, or visa filing charges."
        }
        size="md"
      >
        <form noValidate onSubmit={handleFormSubmit} className="space-y-4">
          <PwSelect
            label="Linked student *"
            value={formState.studentId}
            onChange={(e) => updateField("studentId", e.target.value)}
            error={payErrors.studentId}
          >
            <option value="">
              {students.length === 0 ? "No students in directory yet" : "Select enrolled student..."}
            </option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </PwSelect>

          <PwInput
            label="Service description"
            placeholder="e.g. UK Master's Admission Package"
            value={formState.service}
            onChange={(e) => updateField("service", e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="Total amount (₹) *"
              type="number"
              placeholder="50000"
              value={formState.amount}
              onChange={(e) => updateField("amount", e.target.value)}
              error={payErrors.amount}
            />
            <PwInput
              label="Amount paid (₹)"
              type="number"
              placeholder="25000"
              value={formState.amountPaid}
              onChange={(e) => updateField("amountPaid", e.target.value)}
              error={payErrors.amountPaid}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwSelect
              label="Payment method"
              value={formState.method}
              onChange={(e) => updateField("method", e.target.value as PaymentRecord["method"])}
            >
              <option value="UPI / QR Code">UPI / QR Code (GPay/PhonePe)</option>
              <option value="Bank Transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
              <option value="Credit Card">Credit / Debit Card</option>
              <option value="Cheque / Cash">Cheque / Cash</option>
            </PwSelect>

            <PwInput
              label="Payment / Invoice Date"
              type="date"
              value={formState.paymentDate}
              onChange={(e) => updateField("paymentDate", e.target.value)}
            />
          </div>

          {Number(formState.amount) > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#8F8270]/22 bg-[#F6EFE4]/75 px-3.5 py-2.5 text-[12.5px] tabular-nums">
              <span className="text-[#585651]">
                Pending Due:{" "}
                <strong className="text-[#1C1B17]">
                  ₹
                  {Math.max(
                    0,
                    Number(formState.amount || 0) - Number(formState.amountPaid || 0)
                  ).toLocaleString("en-IN")}
                </strong>
              </span>
              {Number(formState.amountPaid || 0) < Number(formState.amount || 0) && (
                <button
                  type="button"
                  onClick={() => updateField("amountPaid", String(formState.amount))}
                  className="rounded-full bg-[#33312E] hover:bg-[#E99445] px-3 py-1 text-[11px] font-semibold text-white cursor-pointer transition-colors"
                >
                  Mark Full Paid
                </button>
              )}
            </div>
          )}

          {formState.id && (
            <PwSelect
              label="Status override (when unpaid)"
              value={formState.status}
              onChange={(e) => updateField("status", e.target.value as PaymentRecord["status"])}
              hint="If Amount Paid equals Total Amount, status automatically becomes Paid."
            >
              <option value="Pending">Pending</option>
              <option value="Partial">Partial</option>
              <option value="Overdue">Overdue</option>
              <option value="Paid">Paid</option>
            </PwSelect>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => {
                if (payDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setPayDirty(false)
                setFormOpen(false)
              }}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" loading={savingPay}>
              {formState.id ? "Review & Save Changes" : "Save Invoice"}
            </PwButton>
          </div>
        </form>
      </PwModal>

      {/* Quick Update Dues / Record Payment Modal */}
      <PwModal
        open={Boolean(duesTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setDuesTarget(null)
            setDuesError(null)
          }
        }}
        title={duesTarget ? `Update Dues — ${duesTarget.invoiceRef}` : "Update Dues"}
        description={
          duesTarget
            ? `Record a partial or full payment for ${duesTarget.studentName}.`
            : undefined
        }
        size="sm"
      >
        {duesTarget && (
          <form noValidate onSubmit={handleSubmitDuesUpdate} className="space-y-4">
            <div className="grid grid-cols-3 gap-2 rounded-[14px] border border-[#8F8270]/22 bg-[#F6EFE4]/75 p-3 text-center tabular-nums">
              <div>
                <p className="text-[10.5px] uppercase tracking-wider text-[#77736C]">Total</p>
                <p className="text-[13.5px] font-bold text-[#1C1B17]">
                  ₹{duesTarget.amount.toLocaleString("en-IN")}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] uppercase tracking-wider text-[#77736C]">Paid</p>
                <p className="text-[13.5px] font-bold text-[#1F6D2E]">
                  ₹{duesTarget.amountPaid.toLocaleString("en-IN")}
                </p>
              </div>
              <div>
                <p className="text-[10.5px] uppercase tracking-wider text-[#77736C]">Due</p>
                <p className="text-[13.5px] font-bold text-[#9A4E10]">
                  ₹{duesTarget.remaining.toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <PwInput
                label="Payment received now (₹) *"
                type="number"
                placeholder={String(duesTarget.remaining)}
                value={duesAmountInput}
                onChange={(e) => {
                  setDuesAmountInput(e.target.value)
                  if (duesError) setDuesError(null)
                }}
                error={duesError || undefined}
              />
              <button
                type="button"
                onClick={() => {
                  setDuesAmountInput(String(duesTarget.remaining))
                  setDuesError(null)
                }}
                className="rounded-full border border-[#E99445]/40 bg-[#E99445]/14 hover:bg-[#E99445]/24 px-3 py-1 text-[11.5px] font-semibold text-[#9A4E10] cursor-pointer transition-colors"
              >
                Pay Full Due (₹{duesTarget.remaining.toLocaleString("en-IN")})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <PwSelect
                label="Method"
                value={duesMethod}
                onChange={(e) => setDuesMethod(e.target.value as PaymentRecord["method"])}
              >
                <option value="UPI / Card">UPI / Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Online Portal">Online Portal</option>
                <option value="Cheque">Cheque</option>
              </PwSelect>

              <PwInput
                label="Payment Date (IST)"
                type="date"
                value={duesDate}
                onChange={(e) => setDuesDate(e.target.value)}
              />
            </div>

            <div className="rounded-[12px] bg-[#FAF8F4] border border-[#E6E1D8] px-3 py-2 text-[12px] text-[#585651] tabular-nums">
              New Balance Due:{" "}
              <strong className="text-[#1C1B17]">
                ₹
                {Math.max(
                  0,
                  duesTarget.remaining - (Number(duesAmountInput) > 0 ? Number(duesAmountInput) : 0)
                ).toLocaleString("en-IN")}
              </strong>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-[var(--pw-border)]">
              <PwButton type="button" variant="secondary" onClick={() => setDuesTarget(null)}>
                Cancel
              </PwButton>
              <PwButton type="submit" variant="primary">
                Review &amp; Record Payment
              </PwButton>
            </div>
          </form>
        )}
      </PwModal>

      {/* Official Pathway Branded Invoice PDF Modal */}
      <InvoicePdfModal
        invoice={invoicePreview}
        open={Boolean(invoicePreview)}
        onOpenChange={(open) => {
          if (!open) setInvoicePreview(null)
        }}
      />

      {/* Mandatory Confirmation Dialog Before Changing Any Payment Record */}
      <PwModal
        open={Boolean(pendingConfirm)}
        onOpenChange={(open) => {
          if (!open && !confirmBusy) setPendingConfirm(null)
        }}
        title={pendingConfirm?.title || "Confirm Payment Change"}
        description={pendingConfirm?.summary}
        size="sm"
        footer={
          pendingConfirm ? (
            <>
              <PwButton
                type="button"
                variant="secondary"
                disabled={confirmBusy}
                onClick={() => setPendingConfirm(null)}
              >
                Cancel
              </PwButton>
              <PwButton
                type="button"
                variant={pendingConfirm.variant === "danger" ? "danger" : "primary"}
                loading={confirmBusy}
                onClick={runConfirmedAction}
              >
                {pendingConfirm.confirmLabel}
              </PwButton>
            </>
          ) : null
        }
      >
        {pendingConfirm && (
          <ul className="space-y-2 rounded-[14px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] p-4 text-[13px] text-[var(--pw-ink)] tabular-nums">
            {pendingConfirm.details.map((line, idx) => (
              <li key={idx} className="font-medium">
                {line}
              </li>
            ))}
          </ul>
        )}
      </PwModal>
    </div>
  )
}
