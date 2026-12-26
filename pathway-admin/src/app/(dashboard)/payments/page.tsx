import * as React from "react"
import { RouteLoadingSkeleton } from "@/components/layout/route-skeleton"
import { PaymentsClientView } from "./payments-client"

export const metadata = {
  title: "Fee Tracking & Payments | Pathway CRM",
  description: "Track student advisory fees, invoice receipts, pending balances and payment statuses.",
}

export default function PaymentsPage() {
  return (
    <React.Suspense fallback={<RouteLoadingSkeleton withStats columns={7} rows={8} />}>
      <PaymentsClientView />
    </React.Suspense>
  )
}
