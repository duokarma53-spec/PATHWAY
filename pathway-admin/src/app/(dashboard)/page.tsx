import { DashboardClientView } from "./dashboard-client"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Today | Pathway CRM",
  description: "Daily tasks, follow-ups, appointments, uncontacted enquiries, pending documents and payments due.",
}

export default function DashboardPage() {
  return <DashboardClientView />
}
