import { TasksClientView } from "./tasks-client"

export const metadata = {
  title: "CRM Tasks | Pathway",
  description: "Manage follow-ups, document reminders, and counsellor workflows.",
}

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const params = await searchParams
  const defaultCategory = params?.filter === "followups" ? "ALL_FOLLOWUPS" : undefined
  return <TasksClientView defaultCategory={defaultCategory} />
}
