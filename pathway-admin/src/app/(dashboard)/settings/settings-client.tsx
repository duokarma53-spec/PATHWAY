"use client"

import * as React from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import {
  User,
  KeyRound,
  Lock,
  Save,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { verifyOwnerPassword } from "./actions"

function PasswordVerifyGate({ onUnlock }: { onUnlock: () => void }) {
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [isVerifying, setIsVerifying] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password) {
      setError("Please enter your password.")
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
        setError(result.error || "Incorrect password. Please verify your credentials.")
      }
    } catch {
      setError("Unable to verify password right now. Please try again.")
    } finally {
      setIsVerifying(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[65vh] px-3 sm:px-4 w-full">
      <div className="w-full max-w-md p-6 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] flex flex-col gap-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-12 w-12 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-border)] flex items-center justify-center">
            <Lock className="h-6 w-6 text-[var(--ds-accent)]" />
          </div>
          <div>
            <h1 className="text-[20px] font-bold text-[var(--ds-text)]">
              Settings Verification
            </h1>
            <p className="text-[14px] text-[var(--ds-text-secondary)] mt-1">
              Re-enter your Supabase password to unlock account settings.
            </p>
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="verify-password">Account password *</Label>
            <div className="relative">
              <Input
                id="verify-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="Enter your password"
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[4px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {error && (
              <p role="alert" className="text-[12px] text-[var(--ds-danger)] flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isVerifying}>
            {isVerifying ? "Verifying..." : "Unlock Settings"}
          </Button>
        </form>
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
      toast.success("Profile updated")
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update profile"
      toast.error(msg)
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
        setPasswordError(error.message || "Failed to update password.")
        toast.error(error.message || "Failed to update password.")
      } else {
        toast.success("Password updated in Supabase Auth")
        setPasswordState({ newPassword: "", confirmPassword: "" })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unexpected error updating password"
      setPasswordError(msg)
      toast.error(msg)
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
            <h1 className="text-[24px] font-bold text-[var(--ds-text)]">Settings</h1>
            <Badge variant="success">Verified</Badge>
          </div>
          <p className="text-[14px] text-[var(--ds-text-secondary)] mt-0.5">
            Manage your administrative profile and Supabase password.
          </p>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={() => setUnlocked(false)}>
          <Lock className="h-3.5 w-3.5 mr-1.5" /> Lock Settings
        </Button>
      </div>

      {/* Profile Form */}
      <Card>
        <CardHeader className="pb-4 border-b border-[var(--ds-border)]">
          <div className="flex items-center gap-2.5">
            <User className="h-4 w-4 text-[var(--ds-accent)]" />
            <div>
              <CardTitle className="text-[16px]">Profile</CardTitle>
              <CardDescription>Updates your account display details.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <form noValidate onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">Full name *</Label>
                <Input
                  id="name"
                  name="name"
                  value={formState.name}
                  onChange={handleChange}
                  placeholder="e.g. Hatim Suttar"
                />
                {profileErrors.name && (
                  <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                    {profileErrors.name}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">Email address *</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formState.email}
                  onChange={handleChange}
                  placeholder="e.g. hatim@pathwayeducation.com"
                />
                {profileErrors.email && (
                  <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                    {profileErrors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="role">Role</Label>
                <Input
                  id="role"
                  name="role"
                  value={formState.role}
                  readOnly
                  disabled
                  title="Role is managed in Supabase"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  name="phone"
                  value={formState.phone}
                  onChange={handleChange}
                  placeholder="+91 98765 43210"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="company">Consultancy name</Label>
                <Input
                  id="company"
                  name="company"
                  value={formState.company}
                  onChange={handleChange}
                  placeholder="Pathway Education Consultancy"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end border-t border-[var(--ds-border)]">
              <Button type="submit" disabled={isSaving}>
                <Save className="h-4 w-4 mr-1.5" />
                {isSaving ? "Saving..." : "Save Profile"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Password Form */}
      <Card>
        <CardHeader className="pb-4 border-b border-[var(--ds-border)]">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[var(--ds-accent)]" />
            <div>
              <CardTitle className="text-[16px]">Change Password</CardTitle>
              <CardDescription>Updates your password in Supabase Auth.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <form noValidate onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="newPassword">New password *</Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showNew ? "text" : "password"}
                    value={passwordState.newPassword}
                    onChange={(e) => {
                      setPasswordState({ ...passwordState, newPassword: e.target.value })
                      setPasswordError(null)
                    }}
                    className="pr-10"
                    placeholder="At least 6 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? "Hide new password" : "Show new password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[4px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm new password *</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirm ? "text" : "password"}
                    value={passwordState.confirmPassword}
                    onChange={(e) => {
                      setPasswordState({ ...passwordState, confirmPassword: e.target.value })
                      setPasswordError(null)
                    }}
                    className="pr-10"
                    placeholder="Re-enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[4px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            {passwordError ? (
              <p role="alert" className="text-[12px] text-[var(--ds-danger)] flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{passwordError}</span>
              </p>
            ) : passwordState.newPassword &&
              passwordState.confirmPassword &&
              passwordState.newPassword === passwordState.confirmPassword ? (
              <p className="text-[12px] text-[var(--ds-success)] flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Passwords match</span>
              </p>
            ) : null}

            <div className="pt-2 flex justify-end border-t border-[var(--ds-border)]">
              <Button type="submit" variant="outline" disabled={isSavingPassword}>
                {isSavingPassword ? "Updating..." : "Update Password"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <AdminSecurityAndPrivacyPanel />
    </div>
  )
}

function AdminSecurityAndPrivacyPanel() {
  const [mfaFactors, setMfaFactors] = React.useState<{ id: string; friendly_name?: string; status: string }[]>([])
  const [enrolling, setEnrolling] = React.useState(false)
  const [qrSvg, setQrSvg] = React.useState<string | null>(null)
  const [enrollFactorId, setEnrollFactorId] = React.useState<string | null>(null)
  const [totpCode, setTotpCode] = React.useState("")
  const [retentionDays, setRetentionDays] = React.useState("180")
  const [privacyReqs, setPrivacyReqs] = React.useState<
    { id: string; reference_code: string; request_type: string; full_name: string; status: string; created_at: string }[]
  >([])
  const [secEvents, setSecEvents] = React.useState<
    { id: string; event_type: string; severity: string; route: string; created_at: string }[]
  >([])

  const loadGovernance = React.useCallback(async () => {
    const supabase = createClient()
    const [mfaRes, retRes, reqRes, evRes] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.from("retention_settings").select("enquiry_retention_days").eq("id", "global").maybeSingle(),
      supabase.from("privacy_requests").select("id, reference_code, request_type, full_name, status, created_at").order("created_at", { ascending: false }).limit(20),
      supabase.from("security_events").select("id, event_type, severity, route, created_at").order("created_at", { ascending: false }).limit(15),
    ])

    if (mfaRes.data?.totp) {
      setMfaFactors(mfaRes.data.totp.map((f) => ({ id: f.id, friendly_name: f.friendly_name, status: f.status })))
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
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Pathway Authenticator" })
    if (error || !data) {
      toast.error(error?.message || "Unable to start TOTP MFA enrollment")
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
    const { data: chData, error: chErr } = await supabase.auth.mfa.challenge({ factorId: enrollFactorId })
    if (chErr || !chData) {
      toast.error(chErr?.message || "Challenge failed")
      return
    }
    const { error: verErr } = await supabase.auth.mfa.verify({
      factorId: enrollFactorId,
      challengeId: chData.id,
      code: totpCode.trim(),
    })
    if (verErr) {
      toast.error(verErr.message || "Invalid 6-digit code")
      return
    }
    toast.success("Two-factor authentication enabled")
    setQrSvg(null)
    setEnrollFactorId(null)
    setTotpCode("")
    await loadGovernance()
  }

  const saveRetention = async () => {
    const days = Math.min(1825, Math.max(30, Number(retentionDays) || 180))
    const supabase = createClient()
    const { error } = await supabase
      .from("retention_settings")
      .upsert({ id: "global", enquiry_retention_days: days, updated_at: new Date().toISOString() })
    if (error) {
      toast.error(error.message || "Failed to update retention setting")
      return
    }
    toast.success(`Enquiry retention set to ${days} days`)
  }

  const runRetentionPurge = async () => {
    const supabase = createClient()
    const { data, error } = await supabase.rpc("purge_expired_privacy_data")
    if (error) {
      toast.error(error.message || "Retention cleanup failed")
      return
    }
    toast.success(`Cleanup complete: ${JSON.stringify(data)}`)
    await loadGovernance()
  }

  const markRequestCompleted = async (id: string) => {
    const supabase = createClient()
    const { error } = await supabase
      .from("privacy_requests")
      .update({ status: "completed", resolved_at: new Date().toISOString() })
      .eq("id", id)
    if (error) {
      toast.error("Failed to update privacy request")
      return
    }
    setPrivacyReqs((prev) => prev.map((r) => (r.id === id ? { ...r, status: "completed" } : r)))
    toast.success("Privacy request marked completed")
  }

  return (
    <>
      <Card>
        <CardHeader className="pb-4 border-b border-[var(--ds-border)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle className="text-[16px]">Multi-Factor Authentication (TOTP)</CardTitle>
              <CardDescription>Protect privileged owner accounts with an authenticator app.</CardDescription>
            </div>
            <Badge variant="outline">
              {mfaFactors.some((f) => f.status === "verified") ? "MFA Enabled" : "Not Enrolled"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          {mfaFactors.length > 0 && (
            <div className="text-[13px] text-[var(--ds-text-secondary)]">
              Active factors:{" "}
              {mfaFactors.map((f) => `${f.friendly_name || "Authenticator"} (${f.status})`).join(", ")}
            </div>
          )}

          {!qrSvg ? (
            <Button type="button" variant="outline" onClick={startTotpEnroll} disabled={enrolling}>
              {enrolling ? "Starting..." : "Enroll Authenticator App (TOTP)"}
            </Button>
          ) : (
            <form onSubmit={verifyTotpEnroll} className="space-y-3 max-w-sm">
              <p className="text-[13px] text-[var(--ds-text-secondary)]">
                Scan this QR code in Google Authenticator or 1Password, then enter the 6-digit code.
              </p>
              <img src={qrSvg} alt="TOTP MFA QR code" className="h-40 w-40 border border-[var(--ds-border)] rounded-[4px] bg-white p-1" />
              <div className="flex gap-2">
                <Input
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="6-digit code"
                  maxLength={8}
                />
                <Button type="submit">Verify</Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4 border-b border-[var(--ds-border)]">
          <CardTitle className="text-[16px]">Data Retention &amp; Privacy Requests</CardTitle>
          <CardDescription>
            Configure enquiry retention duration, trigger cleanup, and review DPDP rights requests.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ret-days">Enquiry retention (days)</Label>
              <Input
                id="ret-days"
                type="number"
                min={30}
                max={1825}
                value={retentionDays}
                onChange={(e) => setRetentionDays(e.target.value)}
                className="w-36"
              />
            </div>
            <Button type="button" variant="outline" onClick={saveRetention}>
              Save Retention
            </Button>
            <Button type="button" variant="outline" onClick={runRetentionPurge}>
              Run Expired Data Cleanup
            </Button>
          </div>

          <div className="pt-2 border-t border-[var(--ds-border)]">
            <h4 className="text-[14px] font-semibold text-[var(--ds-text)] mb-2">
              Submitted Privacy &amp; Erasure Requests ({privacyReqs.length})
            </h4>
            {privacyReqs.length === 0 ? (
              <p className="text-[13px] text-[var(--ds-text-secondary)]">No privacy requests recorded.</p>
            ) : (
              <div className="space-y-2">
                {privacyReqs.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-[13px] border border-[var(--ds-border)] rounded-[4px] px-3 py-2"
                  >
                    <div>
                      <strong>{r.reference_code}</strong> · {r.request_type} · {r.full_name}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{r.status}</Badge>
                      {r.status !== "completed" && (
                        <Button type="button" size="sm" variant="outline" onClick={() => markRequestCompleted(r.id)}>
                          Mark Completed
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[var(--ds-border)]">
            <h4 className="text-[14px] font-semibold text-[var(--ds-text)] mb-2">
              Recent Security Events ({secEvents.length})
            </h4>
            {secEvents.length === 0 ? (
              <p className="text-[13px] text-[var(--ds-text-secondary)]">No security events logged yet.</p>
            ) : (
              <div className="space-y-1 text-[12px] text-[var(--ds-text-secondary)] tabular-nums">
                {secEvents.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between border-b border-[var(--ds-border)] py-1">
                    <span>
                      [{ev.severity}] <strong>{ev.event_type}</strong> on {ev.route}
                    </span>
                    <span>{new Date(ev.created_at).toLocaleString("en-IN")}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  )
}
