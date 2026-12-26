"use client"

import { toast } from "sonner"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"

const TOAST_BASE_STYLE = {
  borderRadius: "16px",
  border: "1px solid var(--pw-border)",
  background: "var(--pw-surface)",
  color: "var(--pw-ink)",
  boxShadow: "var(--pw-shadow-overlay)",
  fontSize: "13px",
}

export const pwToast = {
  success: (message: string, description?: string) =>
    toast.success(message, {
      description,
      style: {
        ...TOAST_BASE_STYLE,
        borderLeft: "4px solid var(--pw-success)",
      },
    }),
  error: (message: string, description?: string) => {
    const safeMessage = toFriendlyErrorMessage(message, "Action could not be completed.")
    const safeDescription = description
      ? toFriendlyErrorMessage(description, "Please check your details or try again.")
      : undefined
    return toast.error(safeMessage, {
      description: safeDescription,
      style: {
        ...TOAST_BASE_STYLE,
        borderLeft: "4px solid var(--pw-danger)",
      },
    })
  },
  warning: (message: string, description?: string) =>
    toast.warning(message, {
      description,
      style: {
        ...TOAST_BASE_STYLE,
        borderLeft: "4px solid var(--pw-warning)",
      },
    }),
  info: (message: string, description?: string) =>
    toast(message, {
      description,
      style: {
        ...TOAST_BASE_STYLE,
        borderLeft: "4px solid var(--pw-orange)",
      },
    }),
}
