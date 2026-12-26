import * as React from "react"
import { LeadsClientView } from "./leads-client"
import { RouteLoadingSkeleton } from "@/components/layout/route-skeleton"

export const metadata = {
  title: "Leads & Enquiries | Pathway CRM",
  description: "Comprehensive CRM lead management and student acquisition pipeline.",
}

export default function LeadsPage() {
  return (
    <React.Suspense fallback={<RouteLoadingSkeleton columns={6} rows={10} />}>
      <LeadsClientView />
    </React.Suspense>
  )
}
