"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export interface PwInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
  leftIcon?: React.ReactNode
  rightElement?: React.ReactNode
}

export const PwInput = React.forwardRef<HTMLInputElement, PwInputProps>(
  ({ className, label, hint, error, leftIcon, rightElement, id, ...props }, ref) => {
    const generatedId = React.useId()
    const inputId = id || generatedId

    return (
      <div className="space-y-1.5 w-full min-w-0">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[13px] font-medium text-[var(--pw-ink)]"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span
              className="pointer-events-none absolute left-3.5 text-[var(--pw-ink-muted)] flex items-center"
              aria-hidden="true"
            >
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            className={cn(
              "flex h-10 w-full rounded-[var(--pw-radius-control)] border bg-[var(--pw-surface)] px-3.5 py-2 text-[14px] text-[var(--pw-ink)] placeholder:text-[var(--pw-ink-muted)] tabular-nums transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)] focus-visible:border-[var(--pw-ink)]",
              "disabled:cursor-not-allowed disabled:bg-[var(--pw-surface-subtle)] disabled:text-[var(--pw-ink-muted)]",
              leftIcon && "pl-10",
              rightElement && "pr-10",
              error ? "border-[var(--pw-danger)]" : "border-[var(--pw-border)]",
              className
            )}
            {...props}
          />
          {rightElement && (
            <span className="absolute right-2.5 flex items-center">{rightElement}</span>
          )}
        </div>
        {error ? (
          <p role="alert" className="text-[12px] font-medium text-[var(--pw-danger)]">
            {error}
          </p>
        ) : hint ? (
          <p className="text-[12px] text-[var(--pw-ink-secondary)]">{hint}</p>
        ) : null}
      </div>
    )
  }
)
PwInput.displayName = "PwInput"

export interface PwTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  hint?: string
  error?: string
}

export const PwTextarea = React.forwardRef<HTMLTextAreaElement, PwTextareaProps>(
  ({ className, label, hint, error, id, ...props }, ref) => {
    const generatedId = React.useId()
    const areaId = id || generatedId

    return (
      <div className="space-y-1.5 w-full min-w-0">
        {label && (
          <label
            htmlFor={areaId}
            className="block text-[13px] font-medium text-[var(--pw-ink)]"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={areaId}
          aria-invalid={Boolean(error)}
          className={cn(
            "flex min-h-[88px] w-full rounded-[var(--pw-radius-control)] border bg-[var(--pw-surface)] px-3.5 py-2.5 text-[14px] text-[var(--pw-ink)] placeholder:text-[var(--pw-ink-muted)] tabular-nums transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)] focus-visible:border-[var(--pw-ink)]",
            "disabled:cursor-not-allowed disabled:bg-[var(--pw-surface-subtle)] disabled:text-[var(--pw-ink-muted)]",
            error ? "border-[var(--pw-danger)]" : "border-[var(--pw-border)]",
            className
          )}
          {...props}
        />
        {error ? (
          <p role="alert" className="text-[12px] font-medium text-[var(--pw-danger)]">
            {error}
          </p>
        ) : hint ? (
          <p className="text-[12px] text-[var(--pw-ink-secondary)]">{hint}</p>
        ) : null}
      </div>
    )
  }
)
PwTextarea.displayName = "PwTextarea"
