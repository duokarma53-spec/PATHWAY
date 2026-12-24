import { UniversitiesClientView } from "./universities-client"

export const metadata = {
  title: "Universities & Destinations | Pathway CRM",
  description: "Global partner universities directory, country requirements, and admission guidelines.",
}

export default async function UniversitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const params = await searchParams
  const initialTab = params?.tab === "destinations" ? "destinations" : "universities"
  return <UniversitiesClientView initialTab={initialTab} />
}
