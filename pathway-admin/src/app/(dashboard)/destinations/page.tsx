import { redirect } from "next/navigation"

export default function DestinationsRedirectPage() {
  redirect("/universities?tab=destinations")
}
