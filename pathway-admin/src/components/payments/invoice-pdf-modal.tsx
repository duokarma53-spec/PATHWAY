"use client"

import * as React from "react"
import { Download, MessageCircle } from "lucide-react"
import { PwButton, PwModal } from "@/components/design-system"
import { formatIstDate } from "@/lib/date-time"
import type { PaymentRecord } from "@/lib/crm-types"

export interface InvoicePreviewData extends PaymentRecord {
  studentEmail?: string
  studentPhone?: string
}

function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`
}

export function InvoicePdfModal({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: InvoicePreviewData | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (!invoice) return null

  const invoiceDate = formatIstDate(invoice.paymentDate || new Date())
  const statusColor =
    invoice.status === "Paid"
      ? "#1F6D2E"
      : invoice.status === "Overdue"
        ? "#9E2035"
        : "#9A4E10"
  const statusBg =
    invoice.status === "Paid"
      ? "#EBF6ED"
      : invoice.status === "Overdue"
        ? "#FDECEF"
        : "#FDF3E7"

  const handleDownloadPdf = () => {
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    const logoUrl = `${origin}/images/logo.png`
    const safeRef = escapeHtml(invoice.invoiceRef)
    const safeStudent = escapeHtml(invoice.studentName || "Student")
    const safeEmail = escapeHtml(invoice.studentEmail || "")
    const safePhone = escapeHtml(invoice.studentPhone || "")
    const safeService = escapeHtml(invoice.service || "Consultancy Advisory")
    const safeMethod = escapeHtml(invoice.method || "Bank Transfer")
    const safeDate = escapeHtml(invoiceDate)
    const safeStatus = escapeHtml(invoice.status.toUpperCase())

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${safeRef} — Pathway Education Consultancy</title>
  <style>
    @page { size: A4; margin: 18mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Helvetica, Arial, sans-serif;
      color: #1C1B17;
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 720px;
      margin: 0 auto;
      padding: 28px 24px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      padding-bottom: 24px;
      border-bottom: 1px solid #E6E1D8;
    }
    .brand {
      display: flex;
      align-items: flex-start;
      gap: 14px;
    }
    .logo {
      width: 52px;
      height: 52px;
      border-radius: 12px;
      object-fit: contain;
      border: 1px solid #ECE7DE;
      padding: 4px;
      background: #FFFFFF;
    }
    .brand-name {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #1C1B17;
    }
    .brand-sub {
      margin: 4px 0 0;
      font-size: 11.5px;
      line-height: 1.55;
      color: #6B665F;
    }
    .inv-meta {
      text-align: right;
      flex-shrink: 0;
    }
    .inv-title {
      margin: 0;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: #1C1B17;
    }
    .inv-ref {
      margin: 4px 0 8px;
      font-size: 12.5px;
      color: #6B665F;
      font-variant-numeric: tabular-nums;
    }
    .status-pill {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: ${statusColor};
      background: ${statusBg};
    }
    .details {
      display: flex;
      justify-content: space-between;
      gap: 24px;
      padding: 24px 0;
    }
    .label {
      margin: 0 0 6px;
      font-size: 10.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #8F8270;
    }
    .bill-name {
      margin: 0;
      font-size: 15px;
      font-weight: 600;
      color: #1C1B17;
    }
    .bill-line {
      margin: 3px 0 0;
      font-size: 12px;
      color: #585651;
    }
    .meta-right {
      text-align: right;
      font-size: 12px;
      color: #585651;
      line-height: 1.7;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
    }
    th {
      text-align: left;
      font-size: 10.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #6B665F;
      padding: 12px 10px;
      border-top: 1px solid #1C1B17;
      border-bottom: 1px solid #E6E1D8;
      background: #FAF8F4;
    }
    td {
      padding: 16px 10px;
      font-size: 13.5px;
      color: #1C1B17;
      border-bottom: 1px solid #ECE7DE;
      font-variant-numeric: tabular-nums;
    }
    .num { text-align: right; }
    .totals-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 24px;
    }
    .totals {
      width: 280px;
      border: 1px solid #E6E1D8;
      border-radius: 12px;
      padding: 16px 18px;
      background: #FAF8F4;
    }
    .tot-row {
      display: flex;
      justify-content: space-between;
      font-size: 12.5px;
      color: #585651;
      padding: 5px 0;
      font-variant-numeric: tabular-nums;
    }
    .tot-row.final {
      margin-top: 8px;
      padding-top: 10px;
      border-top: 1px solid #D9D1C5;
      font-size: 15px;
      font-weight: 700;
      color: #1C1B17;
    }
    .footer {
      margin-top: 48px;
      padding-top: 18px;
      border-top: 1px solid #E6E1D8;
      display: flex;
      justify-content: space-between;
      gap: 16px;
      font-size: 11px;
      color: #8F8270;
    }
    .sig {
      text-align: right;
      color: #585651;
    }
    .sig strong {
      display: block;
      margin-top: 28px;
      color: #1C1B17;
      font-size: 11.5px;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <img src="${logoUrl}" alt="Pathway Logo" class="logo" />
        <div>
          <h1 class="brand-name">Pathway Education Consultancy</h1>
          <p class="brand-sub">
            1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat<br />
            +91 75062 84722 · WhatsApp +91 94091 61562<br />
            pathwayeduconsultancy53@gmail.com
          </p>
        </div>
      </div>
      <div class="inv-meta">
        <h2 class="inv-title">INVOICE</h2>
        <p class="inv-ref">${safeRef}</p>
        <span class="status-pill">${safeStatus}</span>
      </div>
    </div>

    <div class="details">
      <div>
        <p class="label">Billed To</p>
        <p class="bill-name">${safeStudent}</p>
        ${safePhone ? `<p class="bill-line">${safePhone}</p>` : ""}
        ${safeEmail ? `<p class="bill-line">${safeEmail}</p>` : ""}
      </div>
      <div class="meta-right">
        <p class="label">Payment Details</p>
        <div><strong>Date:</strong> ${safeDate}</div>
        <div><strong>Method:</strong> ${safeMethod}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th class="num">Total</th>
          <th class="num">Paid</th>
          <th class="num">Balance Due</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${safeService}</td>
          <td class="num">${formatInr(invoice.amount)}</td>
          <td class="num">${formatInr(invoice.amountPaid)}</td>
          <td class="num"><strong>${formatInr(invoice.remaining)}</strong></td>
        </tr>
      </tbody>
    </table>

    <div class="totals-wrap">
      <div class="totals">
        <div class="tot-row"><span>Subtotal</span><span>${formatInr(invoice.amount)}</span></div>
        <div class="tot-row"><span>Amount Paid</span><span>${formatInr(invoice.amountPaid)}</span></div>
        <div class="tot-row final"><span>Balance Due</span><span>${formatInr(invoice.remaining)}</span></div>
      </div>
    </div>

    <div class="footer">
      <div>
        Thank you for choosing Pathway Education Consultancy.<br />
        This is a computer-generated invoice.
      </div>
      <div class="sig">
        Authorised Signatory
        <strong>Pathway Education Consultancy</strong>
      </div>
    </div>
  </div>
  <script>
    window.addEventListener("load", function() {
      setTimeout(function() { window.print(); }, 250);
    });
  </script>
</body>
</html>`

    const win = window.open("", "_blank", "width=880,height=920")
    if (!win) return
    win.document.open()
    win.document.write(html)
    win.document.close()
  }

  const shareText = [
    `*Pathway Education Consultancy — Invoice*`,
    `Invoice: ${invoice.invoiceRef}`,
    `Student: ${invoice.studentName}`,
    `Service: ${invoice.service}`,
    `Date: ${invoiceDate}`,
    `Total: ${formatInr(invoice.amount)}`,
    `Paid: ${formatInr(invoice.amountPaid)}`,
    `Balance Due: ${formatInr(invoice.remaining)}`,
    `Status: ${invoice.status}`,
    ``,
    `1st Floor, Yusuf Corner, Godi Road, Dahod 389151`,
    `Call: +91 75062 84722 | WhatsApp: +91 94091 61562`,
  ].join("\n")

  const cleanPhone = (invoice.studentPhone || "").replace(/\D/g, "")
  const waDigits = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone
  const waUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(shareText)}`
    : `https://wa.me/?text=${encodeURIComponent(shareText)}`

  return (
    <PwModal
      open={open}
      onOpenChange={onOpenChange}
      title={`Invoice ${invoice.invoiceRef}`}
      description="Official Pathway Education Consultancy branded invoice."
      size="lg"
      footer={
        <>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#59AD58]/40 bg-[#59AD58]/14 hover:bg-[#59AD58]/22 px-4 py-2 text-[13px] font-semibold text-[#1F6D2E] transition-colors"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Share on WhatsApp</span>
          </a>
          <PwButton type="button" variant="primary" onClick={handleDownloadPdf}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download PDF</span>
          </PwButton>
        </>
      }
    >
      {/* Minimalist white invoice preview sheet */}
      <div className="rounded-[16px] border border-[#E6E1D8] bg-white p-5 sm:p-7 text-[#1C1B17] shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#E6E1D8]">
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo.png"
              alt="Pathway logo"
              className="h-12 w-12 rounded-[12px] border border-[#ECE7DE] object-contain p-1 bg-white shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-[16px] font-bold tracking-tight text-[#1C1B17]">
                Pathway Education Consultancy
              </h3>
              <p className="text-[11.5px] leading-relaxed text-[#6B665F] mt-0.5">
                1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat
                <br />
                +91 75062 84722 · pathwayeduconsultancy53@gmail.com
              </p>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <p className="text-[20px] font-bold tracking-[0.04em] text-[#1C1B17]">
              INVOICE
            </p>
            <p className="text-[12px] text-[#6B665F] tabular-nums mt-0.5">
              {invoice.invoiceRef}
            </p>
            <span
              className="inline-block mt-2 rounded-full px-3 py-0.5 text-[10.5px] font-bold uppercase tracking-wider"
              style={{ color: statusColor, backgroundColor: statusBg }}
            >
              {invoice.status}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-[12.5px]">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8F8270] mb-1">
              Billed To
            </p>
            <p className="text-[14.5px] font-semibold text-[#1C1B17]">
              {invoice.studentName}
            </p>
            {invoice.studentPhone && (
              <p className="text-[#585651] mt-0.5">{invoice.studentPhone}</p>
            )}
            {invoice.studentEmail && (
              <p className="text-[#585651]">{invoice.studentEmail}</p>
            )}
          </div>

          <div className="sm:text-right text-[#585651] space-y-1">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8F8270] mb-1">
              Payment Info
            </p>
            <p>
              <strong className="text-[#1C1B17]">Date:</strong> {invoiceDate}
            </p>
            <p>
              <strong className="text-[#1C1B17]">Method:</strong> {invoice.method}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px] tabular-nums">
            <thead>
              <tr className="border-t border-[#1C1B17] border-b border-[#E6E1D8] bg-[#FAF8F4] text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#6B665F]">
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3 text-right">Paid</th>
                <th className="py-2.5 px-3 text-right">Balance Due</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[#ECE7DE]">
                <td className="py-3.5 px-3 font-medium text-[#1C1B17]">
                  {invoice.service}
                </td>
                <td className="py-3.5 px-3 text-right">{formatInr(invoice.amount)}</td>
                <td className="py-3.5 px-3 text-right text-[#1F6D2E] font-medium">
                  {formatInr(invoice.amountPaid)}
                </td>
                <td className="py-3.5 px-3 text-right font-bold">
                  {formatInr(invoice.remaining)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-full sm:w-64 rounded-[12px] border border-[#E6E1D8] bg-[#FAF8F4] p-4 space-y-1.5 text-[12.5px] tabular-nums">
            <div className="flex justify-between text-[#585651]">
              <span>Subtotal</span>
              <span>{formatInr(invoice.amount)}</span>
            </div>
            <div className="flex justify-between text-[#585651]">
              <span>Amount Paid</span>
              <span>{formatInr(invoice.amountPaid)}</span>
            </div>
            <div className="flex justify-between pt-2 mt-1 border-t border-[#D9D1C5] text-[14.5px] font-bold text-[#1C1B17]">
              <span>Balance Due</span>
              <span>{formatInr(invoice.remaining)}</span>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-[#8F8270] pt-3 border-t border-[#ECE7DE]">
          Thank you for choosing Pathway Education Consultancy. Click{" "}
          <strong>Download PDF</strong> and choose &ldquo;Save as PDF&rdquo; to save &amp; share cleanly.
        </p>
      </div>
    </PwModal>
  )
}
