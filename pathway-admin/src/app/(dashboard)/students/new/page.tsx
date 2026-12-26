import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { StudentForm } from "@/components/forms/student-form"
import { PwButton } from "@/components/design-system"

export default function NewStudentPage() {
  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto pb-14">
      <div className="flex items-center gap-3">
        <PwButton variant="secondary" size="sm" asChild>
          <Link href="/students">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Students</span>
          </Link>
        </PwButton>
        <div>
          <h1 className="text-[26px] font-bold tracking-tight text-[var(--pw-ink)]">
            Add New Student
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Register an enrolled student profile in Supabase.
          </p>
        </div>
      </div>

      <div className="rounded-[var(--pw-radius-card)] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)] p-6 space-y-5">
        <div className="pb-4 border-b border-[var(--pw-border)]">
          <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">Student Information</h2>
          <p className="text-[13px] text-[var(--pw-ink-secondary)] mt-0.5">
            Personal, contact, and academic details.
          </p>
        </div>
        <StudentForm />
      </div>
    </div>
  )
}
