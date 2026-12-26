import * as React from "react"
import { StudentsClientView } from "./students-client"
import { RouteLoadingSkeleton } from "@/components/layout/route-skeleton"

export const metadata = {
  title: "Students | Pathway CRM",
  description: "Manage converted students, application statuses, documents and visa progression.",
}

export default function StudentsPage() {
  return (
    <React.Suspense fallback={<RouteLoadingSkeleton columns={6} rows={10} />}>
      <StudentsClientView />
    </React.Suspense>
  )
}
