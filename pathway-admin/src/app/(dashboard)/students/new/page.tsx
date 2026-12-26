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

      <div className="glass-panel p-6">
        <div className="relative z-[3] space-y-5">
        <div className="pb-4 border-b border-[#8F8270]/20">
          <h2 className="font-display text-[16px] font-bold text-[#33312E]">Student Information</h2>
          <p className="text-[13px] text-[#77736C] mt-0.5">
            Personal, contact, and academic details.
          </p>
        </div>
        <StudentForm />
        </div>
      </div>
    </div>
  )
}
