"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Search,
  Plus,
  Download,
  AlertTriangle,
  Receipt,
  Trash2,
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
import type { PaymentRecord } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import { Modal } from "@/components/ui/modal"
import { Label } from "@/components/ui/label"
import { formatIstDate, toIstDateKey } from "@/lib/date-time"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbPayment(row: any): PaymentRecord {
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

type PaymentSortKey = "invoiceRef" | "studentName" | "service" | "amount" | "amountPaid" | "remaining" | "paymentDate" | "status"
const PAGE_SIZE = 15

export function PaymentsClientView() {
  const [payments, setPayments] = React.useState<PaymentRecord[]>([])
  const [students, setStudents] = React.useState<StudentOption[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [sort, setSort] = React.useState<SortState<PaymentSortKey>>({
    key: "paymentDate",
    direction: "desc",
  })
  const [page, setPage] = React.useState(1)
  const [showAddModal, setShowAddModal] = React.useState(false)
  const [newPay, setNewPay] = React.useState<Partial<PaymentRecord>>({})
  const [payErrors, setPayErrors] = React.useState<Record<string, string>>({})
  const [payDirty, setPayDirty] = React.useState(false)
  const [savingPay, setSavingPay] = React.useState(false)

  const fetchPayments = React.useCallback(async () => {
    try {
      const supabase = createClient()
      const [payRes, stuRes] = await Promise.all([
        supabase
          .from("payments")
          .select("*, students(first_name, last_name)")
          .order("created_at", { ascending: false }),
        supabase
          .from("students")
          .select("id, first_name, last_name")
          .order("first_name", { ascending: true }),
      ])

      if (payRes.error) {
        toast.error("Failed to load payments: " + payRes.error.message)
      } else if (payRes.data) {
        setPayments(payRes.data.map(mapDbPayment))
      }

      if (stuRes.data) {
        setStudents(
          stuRes.data.map((s) => ({
            id: s.id,
            name: `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student",
          }))
        )
      }
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchPayments()
    const supabase = createClient()
    const channel = supabase
      .channel("payments-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => fetchPayments())
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchPayments])

  React.useEffect(() => {
    setPage(1)
  }, [search, statusFilter, sort])

  const hasActiveFilters = search !== "" || statusFilter !== "ALL"
  const clearFilters = () => {
    setSearch("")
    setStatusFilter("ALL")
  }

  const filteredPayments = React.useMemo(() => {
    const q = search.toLowerCase().trim()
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
  }, [payments, search, statusFilter, sort])

  const pagedPayments = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredPayments.slice(start, start + PAGE_SIZE)
  }, [filteredPayments, page])

  // Financial aggregates
  const totalBilled = payments.reduce((acc, p) => acc + p.amount, 0)
  const totalPaid = payments.reduce((acc, p) => acc + p.amountPaid, 0)
  const totalPending = payments.reduce((acc, p) => acc + p.remaining, 0)
  const overdueCount = payments.filter((p) => p.status === "Overdue").length

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!newPay.studentId) nextErrors.studentId = "Please select a student to link this invoice."
    if (!newPay.amount || Number(newPay.amount) <= 0) nextErrors.amount = "Enter a valid amount greater than 0."
    if (Object.keys(nextErrors).length > 0) {
      setPayErrors(nextErrors)
      return
    }

    setPayErrors({})
    setSavingPay(true)
    const amt = Number(newPay.amount)
    const paid = Number(newPay.amountPaid) || 0
    const invoiceRef = "INV-2026-" + Math.floor(1000 + Math.random() * 9000)
    const statusDb = paid >= amt ? "paid" : paid > 0 ? "partial" : "pending"

    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("payments")
        .insert([
          {
            invoice_ref: invoiceRef,
            student_id: newPay.studentId,
            service_description: newPay.service?.trim() || "Consultancy Advisory",
            total_amount: amt,
            paid_amount: paid,
            payment_method: newPay.method || "Bank Transfer",
            payment_date: toIstDateKey(new Date()),
            status: statusDb,
          },
        ])
        .select("*, students(first_name, last_name)")
        .single()

      if (error || !data) {
        toast.error(error?.message || "Failed to save invoice")
        return
      }
      const created = mapDbPayment(data)
      setPayments((prev) => [created, ...prev])
      setPayDirty(false)
      setShowAddModal(false)
      setNewPay({})
      toast.success(`Invoice ${invoiceRef} saved to Supabase`)
    } finally {
      setSavingPay(false)
    }
  }

  const handleLinkStudent = async (paymentId: string, studentId: string) => {
    if (!studentId) return
    const supabase = createClient()
    const { data, error } = await supabase
      .from("payments")
      .update({ student_id: studentId, updated_at: new Date().toISOString() })
      .eq("id", paymentId)
      .select("*, students(first_name, last_name)")
      .single()

    if (error || !data) {
      toast.error(error?.message || "Failed to link invoice to student")
      return
    }
    const updated = mapDbPayment(data)
    setPayments((prev) => prev.map((p) => (p.id === paymentId ? updated : p)))
    toast.success(`Linked ${updated.invoiceRef} to ${updated.studentName}`)
  }

  const unlinkedPayments = React.useMemo(
    () => payments.filter((p) => !p.studentId),
    [payments]
  )

  const handleDeletePayment = async (id: string, ref: string) => {
    if (!window.confirm(`Are you sure you want to delete invoice "${ref}"?`)) {
      return
    }
    const supabase = createClient()
    const { error } = await supabase.from("payments").delete().eq("id", id)
    if (error) {
      toast.error("Failed to delete invoice")
      return
    }
    setPayments((prev) => prev.filter((p) => p.id !== id))
    toast.success(`Payment record "${ref}" deleted`)
  }

  // Export CSV
  const handleExportCSV = () => {
    const headers = ["Invoice Ref", "Student", "Service", "Total Amount", "Amount Paid", "Remaining", "Date", "Method", "Status"]
    const rows = filteredPayments.map(p => [
      p.invoiceRef,
      `"${p.studentName}"`,
      `"${p.service}"`,
      p.amount,
      p.amountPaid,
      p.remaining,
      p.paymentDate,
      `"${p.method}"`,
      p.status
    ])
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `pathway_finance_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exported ${filteredPayments.length} payment records`)
  }

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--ds-text)]">
              Payment &amp; Finance Management
            </h1>
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-success-subtle)] text-[var(--ds-success)] text-xs font-bold border border-[var(--ds-border)]">
              ₹{totalPaid.toLocaleString("en-IN")} Collected
            </span>
          </div>
          <p className="text-xs md:text-sm text-[var(--ds-text-secondary)] mt-1">
            Track student consultancy retainers, university application fees, and visa processing charges.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExportCSV}
          >
            <Download className="h-4 w-4 mr-1.5" /> Export CSV
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => setShowAddModal(true)}
          >
            <Plus className="h-4 w-4 mr-1.5" /> Create Invoice
          </Button>
        </div>
      </div>

      {/* Financial Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 space-y-1">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Total Invoiced</p>
          <p className="text-xl sm:text-2xl font-bold text-[var(--ds-text)] mt-1 tabular-nums">₹{totalBilled.toLocaleString("en-IN")}</p>
          <p className="text-[11px] text-[var(--ds-text-secondary)]">All contracts</p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 space-y-1">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Total Collected</p>
          <p className="text-xl sm:text-2xl font-bold text-[var(--ds-success)] mt-1 tabular-nums">₹{totalPaid.toLocaleString("en-IN")}</p>
          <p className="text-[11px] text-[var(--ds-success)] font-semibold">{((totalPaid / (totalBilled || 1)) * 100).toFixed(0)}% recovery rate</p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 space-y-1">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Outstanding Due</p>
          <p className="text-xl sm:text-2xl font-bold text-[var(--ds-warning)] mt-1 tabular-nums">₹{totalPending.toLocaleString("en-IN")}</p>
          <p className="text-[11px] text-[var(--ds-text-secondary)]">Pending receipts</p>
        </div>

        <div className={`rounded-[8px] border p-4 space-y-1 ${
          overdueCount > 0 ? "border-[var(--ds-danger)]/40 bg-[var(--ds-danger-subtle)]" : "border-[var(--ds-border)] bg-[var(--ds-surface)]"
        }`}>
          <p className="text-[11px] text-[var(--ds-danger)] font-semibold">Overdue Invoices</p>
          <p className="text-xl sm:text-2xl font-bold text-[var(--ds-danger)] mt-1 tabular-nums">{overdueCount}</p>
          <p className="text-[11px] text-[var(--ds-danger)]">Requires collection follow-up</p>
        </div>
      </div>

      {/* Legacy unlinked payments alert */}
      {unlinkedPayments.length > 0 && (
        <div className="p-4 rounded-[8px] bg-[var(--ds-warning-subtle)] border border-[var(--ds-border)] flex items-start gap-3 text-xs">
          <AlertTriangle className="h-4 w-4 text-[var(--ds-warning)] shrink-0 mt-0.5" />
          <div className="space-y-1 text-[var(--ds-warning)]">
            <p className="font-bold text-[var(--ds-warning)]">
              {unlinkedPayments.length} Legacy Payment Row{unlinkedPayments.length > 1 ? "s" : ""} Need Manual Student Linking
            </p>
            <p>
              Invoices missing <code className="tabular-nums text-[var(--ds-warning)]">student_id</code>:{" "}
              <span className="tabular-nums text-[var(--ds-warning)]">
                {unlinkedPayments.map((p) => p.invoiceRef).join(", ")}
              </span>
              . Select the matching student directly in the table below to link them cleanly.
            </p>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
            <input
              placeholder="Search invoices by student name, reference or service..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 h-9 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] text-xs text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] outline-none focus:border-[var(--ds-accent)]"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <NativeSelect
              aria-label="Filter invoices by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto h-9"
            >
              <option value="ALL">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Pending">Pending</option>
              <option value="Overdue">Overdue</option>
            </NativeSelect>

            <ClearFiltersButton visible={hasActiveFilters} onClear={clearFilters} />
          </div>
        </div>
      </div>

      {/* Payments Data Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-[14px] min-w-[750px] tabular-nums">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)]">
                <SortableHead
                  label="Invoice"
                  active={sort.key === "invoiceRef"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "invoiceRef"))}
                  className="pl-4"
                />
                <SortableHead
                  label="Student"
                  active={sort.key === "studentName"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "studentName"))}
                />
                <SortableHead
                  label="Service Package"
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
                  label="Balance Due (₹)"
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
                <th className="py-3 px-3 text-[12px] font-semibold text-[var(--ds-text-secondary)]">Method</th>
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
                  <td colSpan={10} className="py-12 text-center text-[var(--ds-text-secondary)]">
                    Loading invoices...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-6">
                    <EmptyState
                      icon={Receipt}
                      title="No invoices recorded yet"
                      description="Create an invoice to track student consultancy retainers and balances."
                      actionLabel="Create Invoice"
                      onAction={() => setShowAddModal(true)}
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={10} className="p-6">
                    <EmptyState
                      icon={Search}
                      title="No invoices match your filters"
                      description="Clear filters or search by a different student name or invoice reference."
                      actionLabel="Clear filters"
                      onAction={clearFilters}
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : (
                pagedPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--ds-bg)] transition-colors">
                    <td className="py-3.5 px-4 tabular-nums font-medium text-[var(--ds-accent)]">
                      {p.invoiceRef}
                    </td>

                    <td className="py-3.5 px-3 font-bold text-[var(--ds-text)] whitespace-nowrap">
                      {p.studentId ? (
                        p.studentName
                      ) : (
                        <div className="flex flex-col gap-1">
                          <span className="text-xs text-[var(--ds-warning)] font-semibold">Unlinked Legacy Row</span>
                          <NativeSelect
                            defaultValue=""
                            onChange={(e) => handleLinkStudent(p.id, e.target.value)}
                            className="h-7 rounded-[4px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-2 text-[11px] text-[var(--ds-text)] outline-none"
                          >
                            <option value="">Manually link student...</option>
                            {students.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </NativeSelect>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-[var(--ds-text-secondary)]">
                      {p.service}
                    </td>

                    <td className="py-3.5 px-3 font-semibold text-[var(--ds-text)] tabular-nums">
                      ₹{p.amount.toLocaleString("en-IN")}
                    </td>

                    <td className="py-3.5 px-3 font-bold text-[var(--ds-success)] tabular-nums">
                      ₹{p.amountPaid.toLocaleString("en-IN")}
                    </td>

                    <td className="py-3.5 px-3 font-bold tabular-nums">
                      <span className={p.remaining > 0 ? "text-[var(--ds-warning)]" : "text-[var(--ds-text-secondary)]"}>
                        ₹{p.remaining.toLocaleString("en-IN")}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap text-[var(--ds-text-secondary)] tabular-nums">
                      {formatIstDate(p.paymentDate)}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-[4px] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] text-xs font-medium border border-[var(--ds-border)]">
                        {p.method}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusBadge status={p.status} />
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleDeletePayment(p.id, p.invoiceRef)}
                        className="p-1 rounded-[4px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] transition-colors"
                        title="Delete Invoice"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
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

      <Modal
        open={showAddModal}
        onOpenChange={(open) => {
          setShowAddModal(open)
          if (!open) {
            setPayErrors({})
            setPayDirty(false)
          }
        }}
        title="Issue Student Fee Invoice"
        description="Record advisory retainers, application processing fees, or visa filing charges."
        dirty={payDirty}
        className="max-w-md"
      >
        <form noValidate onSubmit={handleAddSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="pStudent">Linked student *</Label>
            <NativeSelect
              id="pStudent"
              value={newPay.studentId || ""}
              onChange={(e) => {
                const stu = students.find((s) => s.id === e.target.value)
                setNewPay({ ...newPay, studentId: e.target.value, studentName: stu?.name })
                setPayDirty(true)
                setPayErrors((prev) => {
                  const next = { ...prev }
                  delete next.studentId
                  return next
                })
              }}
            >
              <option value="">
                {students.length === 0 ? "No students in directory yet" : "Select enrolled student..."}
              </option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
            {payErrors.studentId && (
              <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                {payErrors.studentId}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pService">Service description</Label>
            <Input
              id="pService"
              placeholder="e.g. UK Master's Admission Package"
              value={newPay.service || ""}
              onChange={(e) => {
                setNewPay({ ...newPay, service: e.target.value })
                setPayDirty(true)
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="pAmount">Total amount (₹) *</Label>
              <Input
                id="pAmount"
                type="number"
                placeholder="50000"
                value={newPay.amount || ""}
                onChange={(e) => {
                  setNewPay({ ...newPay, amount: Number(e.target.value) })
                  setPayDirty(true)
                  setPayErrors((prev) => {
                    const next = { ...prev }
                    delete next.amount
                    return next
                  })
                }}
              />
              {payErrors.amount && (
                <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                  {payErrors.amount}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pPaid">Initial payment (₹)</Label>
              <Input
                id="pPaid"
                type="number"
                placeholder="25000"
                value={newPay.amountPaid || ""}
                onChange={(e) => {
                  setNewPay({ ...newPay, amountPaid: Number(e.target.value) })
                  setPayDirty(true)
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pMethod">Payment method</Label>
            <NativeSelect
              id="pMethod"
              value={newPay.method || "Bank Transfer"}
              onChange={(e) => {
                setNewPay({ ...newPay, method: e.target.value as PaymentRecord["method"] })
                setPayDirty(true)
              }}
            >
              <option value="UPI / QR Code">UPI / QR Code (GPay/PhonePe)</option>
              <option value="Bank Transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
              <option value="Credit Card">Credit / Debit Card</option>
              <option value="Cheque / Cash">Cheque / Cash</option>
            </NativeSelect>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (payDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setPayDirty(false)
                setShowAddModal(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingPay}>
              {savingPay ? "Saving..." : "Save Invoice"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
