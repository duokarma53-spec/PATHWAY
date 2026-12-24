import { LeadsClientView } from "./leads-client"

export const metadata = {
  title: "Leads & Enquiries | Pathway CRM",
  description: "Comprehensive CRM lead management and student acquisition pipeline.",
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const params = await searchParams
  const initialTab =
    params?.tab === "enquiries"
      ? "enquiries"
      : params?.tab === "uncontacted"
      ? "uncontacted"
      : "all"
  return <LeadsClientView initialTab={initialTab} />
}
