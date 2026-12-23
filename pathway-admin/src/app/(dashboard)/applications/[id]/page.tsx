import { createClient } from "@/lib/supabase/server"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import { ArrowLeft, Calendar, GraduationCap } from "lucide-react"
import Link from "next/link"

export const dynamic = "force-dynamic"

const DB_STAGE_TO_UI: Record<string, string> = {
  university_shortlisted: "Shortlisted",
  documents_pending: "Documents Pending",
  ready_to_apply: "Ready to Apply",
  application_submitted: "Application Submitted",
  under_university_review: "Under Review",
  conditional_offer_received: "Conditional Offer",
  unconditional_offer_received: "Unconditional Offer",
  deposit_pending: "Deposit Pending",
  fee_deposit_paid: "Deposit Paid",
  cas_i20_issued: "Visa Processing",
  visa_applied: "Visa Processing",
  visa_approved_enrolled: "Completed",
  rejected: "Rejected",
  withdrawn: "Rejected",
}

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params
  const supabase = await createClient()
  const { data: app } = await supabase
    .from("applications")
    .select("*, students(first_name, last_name), universities(name, country), profiles(full_name)")
    .eq("id", resolvedParams.id)
    .maybeSingle()

  if (!app) {
    return (
      <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-16 text-center py-16">
        <h2 className="text-xl font-bold text-foreground">Application Not Found</h2>
        <p className="text-sm text-muted-foreground">This application does not exist or has been removed.</p>
        <div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/applications">Back to Applications</Link>
          </Button>
        </div>
      </div>
    )
  }

  const studentName = app.students
    ? `${app.students.first_name || ""} ${app.students.last_name || ""}`.trim()
    : "Student"
  const universityName = app.universities?.name || "University"
  const countryName = app.universities?.country || "Study Abroad"
  const counsellorName = app.profiles?.full_name || "Owner"

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto pb-16">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" asChild className="rounded-[8px] hover:bg-muted/50 text-xs">
          <Link href="/applications" className="flex items-center gap-1.5">
            <ArrowLeft className="h-4 w-4" /> Back to Applications
          </Link>
        </Button>
        <span className="text-muted-foreground/40">•</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {app.application_ref || `APP-${String(app.id).slice(0, 6).toUpperCase()}`}
        </span>
      </div>

      <Card className="border-border/60 bg-card/85 p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-foreground">{universityName}</h1>
              <StatusBadge status={DB_STAGE_TO_UI[app.status] || app.status} />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {app.course_name} • {countryName} • Intake: <strong className="text-primary">{app.intake_term || "Upcoming"}</strong>
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs font-semibold text-muted-foreground">Tuition Fee:</span>
            <p className="text-lg font-bold text-foreground">{app.tuition_fee || "—"}</p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="border-border/60 bg-card/75 p-5 space-y-3">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-primary" /> Applicant Details
          </h3>
          <div className="text-xs space-y-1">
            <p className="text-muted-foreground">Student Name:</p>
            <p className="font-semibold text-foreground text-sm">{studentName}</p>
            <p className="text-muted-foreground pt-2">Assigned Counsellor:</p>
            <p className="font-semibold text-foreground">{counsellorName}</p>
          </div>
        </Card>

        <Card className="border-border/60 bg-card/75 p-5 space-y-3">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[var(--ds-success)]" /> Milestones &amp; Decisions
          </h3>
          <div className="text-xs space-y-1">
            <p className="text-muted-foreground">Offer Decision:</p>
            <p className="font-semibold text-foreground">{app.offer_status || "Pending"}</p>
            <p className="text-muted-foreground pt-2">Deposit Status:</p>
            <p className="font-semibold text-foreground">{app.deposit_status || "Not Required"}</p>
            <p className="text-muted-foreground pt-2">Application Deadline:</p>
            <p className="font-semibold text-[var(--ds-warning)] tabular-nums">{app.deadline || "Rolling"}</p>
          </div>
        </Card>
      </div>
    </div>
  )
}
