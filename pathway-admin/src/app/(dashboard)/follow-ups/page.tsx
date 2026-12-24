import { redirect } from "next/navigation"

export default function FollowUpsRedirectPage() {
  redirect("/tasks?filter=followups")
}
