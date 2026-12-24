import { StudentsClientView } from "./students-client"

export const metadata = {
  title: "Students | Pathway CRM",
  description: "Manage converted students, application statuses, documents and visa progression.",
}

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const params = await searchParams
  const initialTab =
    params?.tab === "pending-documents" ? "pending-documents" : "students"
  return <StudentsClientView initialTab={initialTab} />
}
