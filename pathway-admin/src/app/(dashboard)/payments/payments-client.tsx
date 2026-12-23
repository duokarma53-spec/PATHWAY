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
import type { PaymentRecord } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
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

export function PaymentsClientView() {
  const [payments, setPayments] = React.useState<PaymentRecord[]>([])
  const [students, setStudents] = React.useState<StudentOption[]>([])
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [showAddModal, setShowAddModal] = React.useState(false)
  const [newPay, setNewPay] = React.useState<Partial<PaymentRecord>>({})

  const fetchPayments = React.useCallback(async () => {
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

  const filteredPayments = React.useMemo(() => {
    return payments.filter((p) => {
      const matchSearch =
        search === "" ||
        p.studentName.toLowerCase().includes(search.toLowerCase()) ||
        p.invoiceRef.toLowerCase().includes(search.toLowerCase()) ||
        p.service.toLowerCase().includes(search.toLowerCase())

      const matchStatus = statusFilter === "ALL" || p.status === statusFilter

      return matchSearch && matchStatus
    })
  }, [payments, search, statusFilter])

  // Financial aggregates
  const totalBilled = payments.reduce((acc, p) => acc + p.amount, 0)
  const totalPaid = payments.reduce((acc, p) => acc + p.amountPaid, 0)
  const totalPending = payments.reduce((acc, p) => acc + p.remaining, 0)
  const overdueCount = payments.filter((p) => p.status === "Overdue").length

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPay.studentId) {
      toast.error("Please select a student to link this invoice")
      return
    }
    if (!newPay.amount || Number(newPay.amount) <= 0) {
      toast.error("Please enter a valid invoice amount")
      return
    }

    const amt = Number(newPay.amount)
    const paid = Number(newPay.amountPaid) || 0
    const invoiceRef = "INV-2026-" + Math.floor(1000 + Math.random() * 9000)
    const statusDb = paid >= amt ? "paid" : paid > 0 ? "partial" : "pending"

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
          payment_date: new Date().toISOString().slice(0, 10),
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
    setShowAddModal(false)
    setNewPay({})
    toast.success(`Invoice ${invoiceRef} saved to Supabase`)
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
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="rounded-[8px] border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[var(--ds-bg)] text-[var(--ds-text)] text-xs h-9 px-3.5 flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-[var(--ds-accent)]" /> Export Ledger
          </Button>

          <Button
            onClick={() => setShowAddModal(true)}
            className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white font-semibold rounded-[8px] text-xs flex items-center gap-1.5 h-9 px-4"
          >
            <Plus className="h-4 w-4" /> Create Invoice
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
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full sm:w-auto h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Statuses</option>
              <option value="Paid" className="bg-[var(--ds-bg)]">Paid</option>
              <option value="Partial" className="bg-[var(--ds-bg)]">Partial</option>
              <option value="Pending" className="bg-[var(--ds-bg)]">Pending</option>
              <option value="Overdue" className="bg-[var(--ds-bg)]">Overdue</option>
            </NativeSelect>
          </div>
        </div>
      </div>

      {/* Payments High-Density Data Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs md:text-sm min-w-[750px]">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] text-[11px] tracking-wider font-semibold">
                <th className="py-3.5 px-4">Invoice Reference</th>
                <th className="py-3.5 px-3">Student Name</th>
                <th className="py-3.5 px-3">Service Package</th>
                <th className="py-3.5 px-3">Total (₹)</th>
                <th className="py-3.5 px-3">Paid (₹)</th>
                <th className="py-3.5 px-3">Balance Due (₹)</th>
                <th className="py-3.5 px-3">Date</th>
                <th className="py-3.5 px-3">Method</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border)]">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-[var(--ds-text-secondary)]">
                    No invoices found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => (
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
                      {p.paymentDate}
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
      </div>

      {/* Add Invoice Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-md bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[var(--ds-text)] rounded-[8px]">
          <form onSubmit={handleAddSubmit}>
            <DialogHeader>
              <DialogTitle className="text-[var(--ds-text)] flex items-center gap-2 text-base font-bold">
                <Receipt className="h-5 w-5 text-[var(--ds-accent)]" /> Issue Student Fee Invoice
              </DialogTitle>
              <DialogDescription className="text-xs text-[var(--ds-text-secondary)]">
                Record advisory retainers, application processing fees, or visa filing charges.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3.5 py-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="pStudent" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Linked Student *</Label>
                <NativeSelect
                  id="pStudent"
                  required
                  value={newPay.studentId || ""}
                  onChange={(e) => {
                    const stu = students.find((s) => s.id === e.target.value)
                    setNewPay({ ...newPay, studentId: e.target.value, studentName: stu?.name })
                  }}
                  className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                >
                  <option value="" className="bg-[var(--ds-bg)]">
                    {students.length === 0 ? "No students in directory yet" : "Select enrolled student..."}
                  </option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id} className="bg-[var(--ds-bg)]">
                      {s.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pService" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Service Description</Label>
                <Input
                  id="pService"
                  placeholder="e.g. UK Master's Comprehensive Admission Package"
                  value={newPay.service || ""}
                  onChange={(e) => setNewPay({ ...newPay, service: e.target.value })}
                  className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pAmount" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Total Amount (₹) *</Label>
                  <Input
                    id="pAmount"
                    type="number"
                    required
                    placeholder="50000"
                    value={newPay.amount || ""}
                    onChange={(e) => setNewPay({ ...newPay, amount: Number(e.target.value) })}
                    className="tabular-nums bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pPaid" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Initial Payment (₹)</Label>
                  <Input
                    id="pPaid"
                    type="number"
                    placeholder="25000"
                    value={newPay.amountPaid || ""}
                    onChange={(e) => setNewPay({ ...newPay, amountPaid: Number(e.target.value) })}
                    className="tabular-nums bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pMethod" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Payment Method</Label>
                <NativeSelect
                  id="pMethod"
                  className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                  value={newPay.method || "Bank Transfer"}
                  onChange={(e) => setNewPay({ ...newPay, method: e.target.value as PaymentRecord["method"] })}
                >
                  <option value="UPI / QR Code" className="bg-[var(--ds-bg)]">UPI / QR Code (GPay/PhonePe)</option>
                  <option value="Bank Transfer" className="bg-[var(--ds-bg)]">Bank Transfer (NEFT/RTGS/IMPS)</option>
                  <option value="Credit Card" className="bg-[var(--ds-bg)]">Credit / Debit Card</option>
                  <option value="Cheque / Cash" className="bg-[var(--ds-bg)]">Cheque / Cash</option>
                </NativeSelect>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowAddModal(false)}
                className="text-xs text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] rounded-[8px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white text-xs font-semibold rounded-[8px]"
              >
                Generate Invoice
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
