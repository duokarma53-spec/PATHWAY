import { DesignSystemPreviewClient } from "./design-system-preview-client"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "Design System Preview | Pathway CRM",
  description: "Shared Pathway CRM redesign tokens and reusable UI component showcase.",
}

export default function DesignSystemPreviewPage() {
  return <DesignSystemPreviewClient />
}
