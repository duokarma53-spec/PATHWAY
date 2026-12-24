"use client"

import * as React from "react"
import { useActionState } from "react"
import { createStudent } from "@/app/(dashboard)/students/actions"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"

const initialState = {
  message: "",
  errors: {},
}

export function StudentForm() {
  const [state, formAction, pending] = useActionState(createStudent, initialState)
  const [dirty, setDirty] = React.useState(false)

  return (
    <form
      action={formAction}
      onChange={() => setDirty(true)}
      className="space-y-6"
    >
      {state?.message && (
        <div
          role="alert"
          className="p-3 text-[14px] font-medium text-[var(--ds-danger)] bg-[var(--ds-danger-subtle)] border border-[var(--ds-danger)] rounded-[4px]"
        >
          {state.message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="first_name">First name *</Label>
          <Input id="first_name" name="first_name" required placeholder="Aarav" />
          {state?.errors?.first_name && (
            <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
              {state.errors.first_name[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="last_name">Last name *</Label>
          <Input id="last_name" name="last_name" required placeholder="Mehta" />
          {state?.errors?.last_name && (
            <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
              {state.errors.last_name[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Email address *</Label>
          <Input id="email" name="email" type="email" required placeholder="aarav@example.com" />
          {state?.errors?.email && (
            <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
              {state.errors.email[0]}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone number</Label>
          <Input id="phone" name="phone" type="tel" placeholder="+91 98200..." />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="country">Country</Label>
          <Input id="country" name="country" placeholder="India" />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="city">City</Label>
          <Input id="city" name="city" placeholder="Mumbai" />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="current_institution">Current institution</Label>
          <Input id="current_institution" name="current_institution" placeholder="University of Mumbai" />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="grade_level">Qualification / grade</Label>
          <Input id="grade_level" name="grade_level" placeholder="Undergraduate Year 3" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          name="notes"
          rows={4}
          placeholder="Any initial notes about the student's goals or requirements..."
        />
      </div>

      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          type="button"
          onClick={() => {
            if (dirty && !window.confirm("You have unsaved changes. Discard them?")) return
            window.history.back()
          }}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {pending ? "Saving..." : "Save Student"}
        </Button>
      </div>
    </form>
  )
}
