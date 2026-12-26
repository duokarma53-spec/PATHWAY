"use client"

import * as React from "react"
import { useActionState } from "react"
import { createStudent } from "@/app/(dashboard)/students/actions"
import { PwButton, PwErrorState, PwInput, PwTextarea } from "@/components/design-system"

const initialState = {
  message: "",
  errors: {},
}

export function StudentForm() {
  const [state, formAction, pending] = useActionState(createStudent, initialState)
  const [dirty, setDirty] = React.useState(false)

  return (
    <form action={formAction} onChange={() => setDirty(true)} className="space-y-6">
      {state?.message && <PwErrorState title="Could not save student" message={state.message} />}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <PwInput
          id="first_name"
          name="first_name"
          label="First name *"
          required
          placeholder="Aarav"
          error={state?.errors?.first_name?.[0]}
        />

        <PwInput
          id="last_name"
          name="last_name"
          label="Last name *"
          required
          placeholder="Mehta"
          error={state?.errors?.last_name?.[0]}
        />

        <PwInput
          id="email"
          name="email"
          type="email"
          label="Email address *"
          required
          placeholder="aarav@example.com"
          error={state?.errors?.email?.[0]}
        />

        <PwInput
          id="phone"
          name="phone"
          type="tel"
          label="Phone number"
          placeholder="+91 98200 00000"
        />

        <PwInput id="country" name="country" label="Country" placeholder="India" />

        <PwInput id="city" name="city" label="City" placeholder="Mumbai" />

        <PwInput
          id="current_institution"
          name="current_institution"
          label="Current institution"
          placeholder="University of Mumbai"
        />

        <PwInput
          id="grade_level"
          name="grade_level"
          label="Qualification / grade"
          placeholder="Undergraduate Year 3"
        />
      </div>

      <PwTextarea
        id="notes"
        name="notes"
        label="Notes"
        rows={4}
        placeholder="Any initial notes about the student's goals or requirements..."
      />

      <div className="flex flex-wrap justify-end gap-2.5 pt-2 border-t border-[var(--pw-border)]">
        <PwButton
          variant="secondary"
          type="button"
          onClick={() => {
            if (dirty && !window.confirm("You have unsaved changes. Discard them?")) return
            window.history.back()
          }}
        >
          Cancel
        </PwButton>
        <PwButton type="submit" variant="primary" loading={pending}>
          {pending ? "Saving..." : "Save Student"}
        </PwButton>
      </div>
    </form>
  )
}
