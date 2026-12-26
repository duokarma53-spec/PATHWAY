import { ApplicationDetailClient } from "./application-detail-client"

export const dynamic = "force-dynamic"

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params
  return <ApplicationDetailClient applicationId={resolvedParams.id} />
}
