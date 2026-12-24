import { redirect } from "next/navigation"

export default function InquiriesRedirectPage() {
  redirect("/leads?tab=enquiries")
}
