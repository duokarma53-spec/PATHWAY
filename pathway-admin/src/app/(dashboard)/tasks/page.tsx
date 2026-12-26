import * as React from "react"
import { TasksClientView } from "./tasks-client"
import { RouteLoadingSkeleton } from "@/components/layout/route-skeleton"

export const metadata = {
  title: "CRM Tasks | Pathway",
  description: "Manage follow-ups, document reminders, and counsellor workflows.",
}

export default function TasksPage() {
  return (
    <React.Suspense fallback={<RouteLoadingSkeleton withStats columns={5} rows={8} />}>
      <TasksClientView />
    </React.Suspense>
  )
}
