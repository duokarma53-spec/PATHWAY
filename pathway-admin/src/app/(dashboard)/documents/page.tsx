import { redirect } from "next/navigation"

export default function DocumentsRedirectPage() {
  redirect("/students?tab=pending-documents")
}
