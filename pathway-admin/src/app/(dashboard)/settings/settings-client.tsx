"use client"

import * as React from "react"
import Image from "next/image"
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Save,
  ShieldCheck,
  User,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { verifyOwnerPassword } from "./actions"
import {
  PwButton,
  PwInput,
  PwStatusBadge,
  pwToast,
} from "@/components/design-system"

function PasswordVerifyGate({ onUnlock }: { onUnlock: () => void }) {
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [isVerifying, setIsVerifying] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password) {
      setError("Please enter your account password.")
      return
    }

    setIsVerifying(true)
    setError(null)
    try {
      const result = await verifyOwnerPassword(password)
      if (result.ok) {
        setPassword("")
        onUnlock()
      } else {
        setError(result.error || "Incorrect password. Please verify your account credentials.")
      }
    } catch {
      setError("Unable to verify password right now. Please try again.")
    } finally {
      setIsVerifying(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[65vh] px-3 sm:px-4 w-full">
      <div className="glass-panel w-full max-w-md p-7 overflow-hidden">
        <div className="relative z-[3] flex flex-col gap-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-12 w-12 rounded-[16px] bg-[#E99445]/18 border border-[#E99445]/35 flex items-center justify-center">
            <Lock className="h-5 w-5 text-[#B45D14]" />
          </div>
          <div>
            <h1 className="font-display text-[20px] font-bold text-[#33312E]">
              Settings Verification
            </h1>
            <p className="text-[13px] text-[#77736C] mt-1">
              Re-enter your account password to unlock account settings.
            </p>
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <PwInput
            id="verify-password"
            label="Account password *"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              if (error) setError(null)
            }}
            placeholder="Enter your account password"
            error={error || undefined}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="p-1 rounded-full text-[#77736C] hover:text-[#33312E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445] cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          <PwButton type="submit" variant="primary" className="w-full" loading={isVerifying}>
            {isVerifying ? "Verifying..." : "Unlock Settings"}
          </PwButton>
        </form>
        </div>
      </div>
    </div>
  )
}

export function SettingsClientView() {
  const { profile, updateProfile } = useAdminProfile()
  const [unlocked, setUnlocked] = React.useState(false)

  const [formState, setFormState] = React.useState({
    name: profile.name,
    email: profile.email,
    role: profile.role,
    phone: profile.phone,
    company: profile.company,
  })
  const [profileErrors, setProfileErrors] = React.useState<Record<string, string>>({})

  const [passwordState, setPasswordState] = React.useState({
    newPassword: "",
    confirmPassword: "",
  })
  const [passwordError, setPasswordError] = React.useState<string | null>(null)
  const [showNew, setShowNew] = React.useState(false)
  const [showConfirm, setShowConfirm] = React.useState(false)

  const [isSaving, setIsSaving] = React.useState(false)
  const [isSavingPassword, setIsSavingPassword] = React.useState(false)

  React.useEffect(() => {
    setFormState({
      name: profile.name,
      email: profile.email,
      role: profile.role,
      phone: profile.phone,
      company: profile.company,
    })
  }, [profile])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const key = e.target.name
    setFormState((prev) => ({ ...prev, [key]: e.target.value }))
    setProfileErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!formState.name.trim()) nextErrors.name = "Full name is required."
    if (!formState.email.trim()) nextErrors.email = "Email address is required."
    if (Object.keys(nextErrors).length > 0) {
      setProfileErrors(nextErrors)
      return
    }

    setProfileErrors({})
    setIsSaving(true)
    try {
      await updateProfile(formState)
      pwToast.success("Profile updated")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update profile"
      pwToast.error("Could not update profile", msg)
    } finally {
      setIsSaving(false)
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (passwordState.newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters long.")
      return
    }
    if (passwordState.newPassword !== passwordState.confirmPassword) {
      setPasswordError("Passwords do not match.")
      return
    }

    setPasswordError(null)
    setIsSavingPassword(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.updateUser({
        password: passwordState.newPassword,
      })

      if (error) {
        const msg = toFriendlyErrorMessage(error, "Failed to update account password.")
        setPasswordError(msg)
        pwToast.error(msg)
      } else {
        pwToast.success("Account password updated")
        setPasswordState({ newPassword: "", confirmPassword: "" })
      }
    } catch (err: unknown) {
      const msg = toFriendlyErrorMessage(err, "Unexpected error updating account password.")
      setPasswordError(msg)
      pwToast.error(msg)
    } finally {
      setIsSavingPassword(false)
    }
  }

  if (!unlocked) {
    return <PasswordVerifyGate onUnlock={() => setUnlocked(true)} />
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">Settings</h1>
            <PwStatusBadge status="Active" tone="success" />
          </div>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Manage your administrative profile and account password.
          </p>
        </div>

        <PwButton type="button" variant="secondary" size="sm" onClick={() => setUnlocked(false)}>
          <Lock className="h-3.5 w-3.5" /> Lock Settings
        </PwButton>
      </div>

      {/* Profile Form */}
      <section className="glass-panel overflow-hidden">
        <div className="relative z-[3]">
        <div className="px-6 py-4 border-b border-[#8F8270]/20 flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-[#E99445]/16 border border-[#E99445]/30 flex items-center justify-center">
            <User className="h-4 w-4 text-[#B45D14]" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">Profile</h2>
            <p className="text-[12px] text-[var(--pw-ink-secondary)]">
              Updates your account display details.
            </p>
          </div>
        </div>
        <div className="p-6">
          <form noValidate onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PwInput
                id="name"
                name="name"
                label="Full name *"
                value={formState.name}
                onChange={handleChange}
                placeholder="e.g. Hatim Suttar"
                error={profileErrors.name}
              />

              <PwInput
                id="email"
                name="email"
                label="Email address *"
                type="email"
                value={formState.email}
                onChange={handleChange}
                placeholder="e.g. hatim@pathwayeducation.com"
                error={profileErrors.email}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <PwInput
                id="role"
                name="role"
                label="Role"
                value={formState.role}
                readOnly
                disabled
                title="Role is managed centrally"
              />

              <PwInput
                id="phone"
                name="phone"
                label="Phone"
                value={formState.phone}
                onChange={handleChange}
                placeholder="+91 98765 43210"
              />

              <PwInput
                id="company"
                name="company"
                label="Consultancy name"
                value={formState.company}
                onChange={handleChange}
                placeholder="Pathway Education Consultancy"
              />
            </div>

            <div className="pt-3 flex justify-end border-t border-[#8F8270]/20">
              <PwButton type="submit" variant="primary" size="sm" loading={isSaving}>
                <Save className="h-4 w-4" />
                {isSaving ? "Saving..." : "Save Profile"}
              </PwButton>
            </div>
          </form>
        </div>
        </div>
      </section>

      {/* Password Form */}
      <section className="glass-panel overflow-hidden">
        <div className="relative z-[3]">
        <div className="px-6 py-4 border-b border-[#8F8270]/20 flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-[#E99445]/16 border border-[#E99445]/30 flex items-center justify-center">
            <KeyRound className="h-4 w-4 text-[#B45D14]" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">Change Account Password</h2>
            <p className="text-[12px] text-[var(--pw-ink-secondary)]">
              Update the password used to sign in and unlock sensitive settings.
            </p>
          </div>
        </div>
        <div className="p-6">
          <form noValidate onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PwInput
                id="newPassword"
                label="New account password *"
                type={showNew ? "text" : "password"}
                value={passwordState.newPassword}
                onChange={(e) => {
                  setPasswordState({ ...passwordState, newPassword: e.target.value })
                  setPasswordError(null)
                }}
                placeholder="At least 6 characters"
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? "Hide new password" : "Show new password"}
                    className="p-1 rounded-full text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] cursor-pointer"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />

              <PwInput
                id="confirmPassword"
                label="Confirm new password *"
                type={showConfirm ? "text" : "password"}
                value={passwordState.confirmPassword}
                onChange={(e) => {
                  setPasswordState({ ...passwordState, confirmPassword: e.target.value })
                  setPasswordError(null)
                }}
                placeholder="Re-enter new password"
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                    className="p-1 rounded-full text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] cursor-pointer"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
              />
            </div>

            {passwordError ? (
              <p role="alert" className="text-[12px] font-medium text-[var(--pw-danger)] flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{passwordError}</span>
              </p>
            ) : passwordState.newPassword &&
              passwordState.confirmPassword &&
              passwordState.newPassword === passwordState.confirmPassword ? (
              <p className="text-[12px] font-medium text-[var(--pw-success)] flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Passwords match</span>
              </p>
            ) : null}

            <div className="pt-3 flex justify-end border-t border-[#8F8270]/20">
              <PwButton type="submit" variant="secondary" size="sm" loading={isSavingPassword}>
                {isSavingPassword ? "Updating..." : "Update Password"}
              </PwButton>
            </div>
          </form>
        </div>
        </div>
      </section>

      <AdminSecurityAndPrivacyPanel />
    </div>
  )
}

function AdminSecurityAndPrivacyPanel() {
  const [mfaFactors, setMfaFactors] = React.useState<
    { id: string; friendly_name?: string; status: string }[]
  >([])
  const [enrolling, setEnrolling] = React.useState(false)
  const [qrSvg, setQrSvg] = React.useState<string | null>(null)
  const [enrollFactorId, setEnrollFactorId] = React.useState<string | null>(null)
  const [totpCode, setTotpCode] = React.useState("")
  const [retentionDays, setRetentionDays] = React.useState("180")
  const [privacyReqs, setPrivacyReqs] = React.useState<
    {
      id: string
      reference_code: string
      request_type: string
      full_name: string
      status: string
      created_at: string
    }[]
  >([])
  const [secEvents, setSecEvents] = React.useState<
    { id: string; event_type: string; severity: string; route: string; created_at: string }[]
  >([])
  const [clearingSecEvents, setClearingSecEvents] = React.useState(false)

  const loadGovernance = React.useCallback(async () => {
    const supabase = createClient()
    const [mfaRes, retRes, reqRes, evRes] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase
        .from("retention_settings")
        .select("enquiry_retention_days")
        .eq("id", "global")
        .maybeSingle(),
      supabase
        .from("privacy_requests")
        .select("id, reference_code, request_type, full_name, status, created_at")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("security_events")
        .select("id, event_type, severity, route, created_at")
        .order("created_at", { ascending: false })
        .limit(15),
    ])

    if (mfaRes.data?.totp) {
      setMfaFactors(
        mfaRes.data.totp.map((f) => ({ id: f.id, friendly_name: f.friendly_name, status: f.status }))
      )
    }
    if (retRes.data?.enquiry_retention_days) {
      setRetentionDays(String(retRes.data.enquiry_retention_days))
    }
    if (reqRes.data) setPrivacyReqs(reqRes.data)
    if (evRes.data) setSecEvents(evRes.data)
  }, [])

  React.useEffect(() => {
    loadGovernance()
  }, [loadGovernance])

  const startTotpEnroll = async () => {
    setEnrolling(true)
    const supabase = createClient()
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Pathway Authenticator",
    })
    if (error || !data) {
      pwToast.error("Unable to start authenticator app setup", error?.message)
      setEnrolling(false)
      return
    }
    setEnrollFactorId(data.id)
    setQrSvg(data.totp.qr_code)
    setEnrolling(false)
  }

  const verifyTotpEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!enrollFactorId || totpCode.trim().length < 6) return
    const supabase = createClient()
    const { data: chData, error: chErr } = await supabase.auth.mfa.challenge({
      factorId: enrollFactorId,
    })
    if (chErr || !chData) {
      pwToast.error("Challenge failed", chErr?.message)
      return
    }
    const { error: verErr } = await supabase.auth.mfa.verify({
      factorId: enrollFactorId,
      challengeId: chData.id,
      code: totpCode.trim(),
    })
    if (verErr) {
      pwToast.error("Invalid 6-digit code", verErr.message)
      return
    }
    pwToast.success("Two-factor authentication enabled")
    setQrSvg(null)
    setEnrollFactorId(null)
    setTotpCode("")
    await loadGovernance()
  }

  const removeAuthenticatorFactor = async (factorId: string, label?: string) => {
    const confirmed = window.confirm(
      `Turn off two-factor authentication for "${label || "Authenticator"}"? Future logins will only require your email and password.`
    )
    if (!confirmed) return
    const supabase = createClient()
    const { error } = await supabase.auth.mfa.unenroll({ factorId })
    if (error) {
      pwToast.error("Could not remove authenticator app", error.message)
      return
    }
    pwToast.success("Two-factor authentication turned off")
    await loadGovernance()
  }

  const saveRetention = async () => {
    const days = Math.min(1825, Math.max(30, Number(retentionDays) || 180))
    const supabase = createClient()
    const { error } = await supabase
      .from("retention_settings")
      .upsert({ id: "global", enquiry_retention_days: days, updated_at: new Date().toISOString() })
    if (error) {
      pwToast.error("Failed to update retention setting", error.message)
      return
    }
    pwToast.success(`Enquiry retention set to ${days} days`)
  }

  const runRetentionPurge = async () => {
    const supabase = createClient()
    const { data, error } = await supabase.rpc("purge_expired_privacy_data")
    if (error) {
      pwToast.error("Retention cleanup failed", error.message)
      return
    }
    pwToast.success("Expired privacy cleanup complete", JSON.stringify(data))
    await loadGovernance()
  }

  const markRequestCompleted = async (id: string) => {
    const supabase = createClient()
    const { error } = await supabase
      .from("privacy_requests")
      .update({ status: "completed", resolved_at: new Date().toISOString() })
      .eq("id", id)
    if (error) {
      pwToast.error("Failed to update privacy request", error.message)
      return
    }
    setPrivacyReqs((prev) => prev.map((r) => (r.id === id ? { ...r, status: "completed" } : r)))
    pwToast.success("Privacy request marked completed")
  }

  const clearSecurityEvents = async () => {
    if (secEvents.length === 0 || clearingSecEvents) return
    const confirmed = window.confirm(
      `Clear all ${secEvents.length} recent security event log(s)? This cannot be undone.`
    )
    if (!confirmed) return
    setClearingSecEvents(true)
    try {
      const supabase = createClient()
      const ids = secEvents.map((ev) => ev.id)
      const { error } = await supabase.from("security_events").delete().in("id", ids)
      if (error) {
        pwToast.error("Could not clear security logs", error.message)
        return
      }
      setSecEvents([])
      pwToast.success("Security logs cleared")
    } finally {
      setClearingSecEvents(false)
    }
  }

  const mfaEnabled = mfaFactors.some((f) => f.status === "verified")

  return (
    <>
      <section className="glass-panel overflow-hidden">
        <div className="relative z-[3]">
        <div className="px-6 py-4 border-b border-[#8F8270]/20 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">
              Two-Factor Authentication (Authenticator App)
            </h2>
            <p className="text-[12px] text-[var(--pw-ink-secondary)]">
              Protect privileged owner accounts with an authenticator app.
            </p>
          </div>
          <PwStatusBadge
            status={mfaEnabled ? "Enabled" : "Not Set Up"}
            tone={mfaEnabled ? "success" : "neutral"}
          />
        </div>
        <div className="p-6 space-y-4">
          {mfaFactors.length > 0 && (
            <div className="space-y-2">
              {mfaFactors.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--pw-border)] bg-white/45 px-3.5 py-2.5 text-[13px]"
                >
                  <span className="text-[var(--pw-ink)] font-medium break-words">
                    {f.friendly_name || "Authenticator"}{" "}
                    <span className="text-[var(--pw-ink-muted)] font-normal">({f.status})</span>
                  </span>
                  <PwButton
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => removeAuthenticatorFactor(f.id, f.friendly_name)}
                  >
                    Turn Off
                  </PwButton>
                </div>
              ))}
            </div>
          )}

          {!qrSvg ? (
            <PwButton type="button" variant="secondary" size="sm" onClick={startTotpEnroll} loading={enrolling}>
              {enrolling ? "Starting..." : "Set Up Authenticator App"}
            </PwButton>
          ) : (
            <form onSubmit={verifyTotpEnroll} className="space-y-3 max-w-sm">
              <p className="text-[13px] text-[var(--pw-ink-secondary)]">
                Scan this QR code in Google Authenticator or 1Password, then enter the 6-digit code.
              </p>
              <Image
                unoptimized
                src={qrSvg}
                alt="Authenticator app QR code"
                width={160}
                height={160}
                className="h-40 w-40 border border-[var(--pw-border)] rounded-[14px] bg-white p-1.5"
              />
              <div className="flex gap-2">
                <PwInput
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="6-digit code"
                  maxLength={8}
                />
                <PwButton type="submit" variant="primary" size="md">
                  Verify
                </PwButton>
              </div>
            </form>
          )}
        </div>
        </div>
      </section>

      <section className="glass-panel overflow-hidden">
        <div className="relative z-[3]">
        <div className="px-6 py-4 border-b border-[#8F8270]/20">
          <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">
            Data Retention &amp; Privacy Requests
          </h2>
          <p className="text-[12px] text-[var(--pw-ink-secondary)]">
            Choose how long old website enquiries are kept, run cleanup, and review privacy requests.
          </p>
        </div>
        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-44">
              <PwInput
                id="ret-days"
                label="Enquiry retention (days)"
                type="number"
                min={30}
                max={1825}
                value={retentionDays}
                onChange={(e) => setRetentionDays(e.target.value)}
              />
            </div>
            <PwButton type="button" variant="secondary" size="md" onClick={saveRetention}>
              Save Retention
            </PwButton>
            <PwButton type="button" variant="secondary" size="md" onClick={runRetentionPurge}>
              Run Expired Data Cleanup
            </PwButton>
          </div>

          <div className="pt-4 border-t border-[var(--pw-border)]">
            <h3 className="text-[14px] font-semibold text-[var(--pw-ink)] mb-2.5">
              Submitted Privacy &amp; Erasure Requests ({privacyReqs.length})
            </h3>
            {privacyReqs.length === 0 ? (
              <p className="text-[13px] text-[var(--pw-ink-muted)]">No privacy requests recorded.</p>
            ) : (
              <div className="space-y-2">
                {privacyReqs.map((r) => (
                  <div
                    key={r.id}
                    className="glass-pill flex flex-wrap items-center justify-between gap-2 text-[13px] rounded-[14px] px-4 py-2.5"
                  >
                    <div>
                      <strong className="text-[var(--pw-ink)]">{r.reference_code}</strong> ·{" "}
                      <span className="text-[var(--pw-ink-secondary)]">{r.request_type}</span> ·{" "}
                      <span className="text-[var(--pw-ink)]">{r.full_name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <PwStatusBadge status={r.status} />
                      {r.status !== "completed" && (
                        <PwButton
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => markRequestCompleted(r.id)}
                        >
                          Mark Completed
                        </PwButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[var(--pw-border)]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <h3 className="text-[14px] font-semibold text-[var(--pw-ink)]">
                Recent Security Events ({secEvents.length})
              </h3>
              {secEvents.length > 0 && (
                <PwButton
                  type="button"
                  size="sm"
                  variant="danger"
                  loading={clearingSecEvents}
                  onClick={clearSecurityEvents}
                >
                  Clear Logs
                </PwButton>
              )}
            </div>
            {secEvents.length === 0 ? (
              <p className="text-[13px] text-[var(--pw-ink-muted)]">No security events logged yet.</p>
            ) : (
              <div className="space-y-1 text-[12px] text-[var(--pw-ink-secondary)] tabular-nums">
                {secEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between border-b border-[var(--pw-border)] py-2"
                  >
                    <span>
                      <strong className="text-[var(--pw-ink)] capitalize">{ev.event_type.replace(/_/g, " ")}</strong>
                    </span>
                    <span className="text-[var(--pw-ink-muted)]">
                      {new Date(ev.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        </div>
      </section>
    </>
  )
}
