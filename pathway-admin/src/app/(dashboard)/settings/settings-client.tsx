"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAdminProfile } from "@/lib/profile/use-admin-profile";
import {
  User,
  Mail,
  Shield,
  Phone,
  Building2,
  KeyRound,
  Lock,
  Unlock,
  Save,
  Eye,
  EyeOff,
  ShieldCheck,
  Globe2,
  Clock,
  Sparkles,
  AlertTriangle,
  RotateCcw
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { verifyOwnerPassword } from "./actions";

// ── Password Re-verification Gate ─────────────────────────────────────────────
function PasswordVerifyGate({ onUnlock }: { onUnlock: () => void }) {
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isVerifying, setIsVerifying] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;

    setIsVerifying(true);
    setError(null);
    try {
      const result = await verifyOwnerPassword(password);
      if (result.ok) {
        setPassword("");
        onUnlock();
      } else {
        setError(result.error || "Incorrect password. Please verify your credentials.");
      }
    } catch {
      setError("Unable to verify password right now. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[65vh] px-3 sm:px-4 w-full">
      <div className="w-full max-w-sm sm:max-w-md p-5 sm:p-8 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] flex flex-col items-center gap-5 sm:gap-6 relative overflow-hidden box-border">
        <div className="flex flex-col items-center gap-3 text-center w-full">
          <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-primary/30 flex items-center justify-center">
            <Lock className="h-7 w-7 sm:h-8 sm:w-8 text-primary" />
          </div>
          <div className="px-1">
            <h2 className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
              Administrative Clearance
            </h2>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed mx-auto">
              Re-enter your Supabase account password to unlock sensitive account credentials and administrative controls.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col items-stretch gap-4 w-full">
          <div className="space-y-1.5">
            <Label htmlFor="verify-password" className="text-xs font-semibold text-foreground">
              Account Password
            </Label>
            <div className="relative">
              <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                id="verify-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter your password"
                className="pl-9 pr-10 h-11 rounded-[8px] text-xs bg-[var(--ds-bg)] border-[var(--ds-border)] text-foreground focus:border-primary/70"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-1.5 text-xs text-destructive font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button
            type="submit"
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-[8px] h-11 text-xs transition-all mt-1"
            disabled={isVerifying || !password}
          >
            {isVerifying ? "Verifying Credentials..." : "Unlock Security Settings"}
          </Button>
        </form>
      </div>
    </div>
  );
}

// ── Main Settings View ────────────────────────────────────────────────────────
export function SettingsClientView() {
  const { profile, updateProfile } = useAdminProfile();
  const [unlocked, setUnlocked] = React.useState(false);

  const [formState, setFormState] = React.useState({
    name: profile.name,
    email: profile.email,
    role: profile.role,
    phone: profile.phone,
    company: profile.company,
  });

  const [passwordState, setPasswordState] = React.useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);

  const [isSaving, setIsSaving] = React.useState(false);
  const [isSavingPassword, setIsSavingPassword] = React.useState(false);

  // Sync form state when profile finishes initial loading
  React.useEffect(() => {
    setFormState({
      name: profile.name,
      email: profile.email,
      role: profile.role,
      phone: profile.phone,
      company: profile.company,
    });
  }, [profile]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormState((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateProfile(formState);
      toast.success("Profile alterations saved successfully!", {
        description: `Name updated to "${formState.name}" and email to "${formState.email}".`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to update profile";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordState.newPassword !== passwordState.confirmPassword) {
      toast.error("Passwords do not match. Please verify.");
      return;
    }
    if (passwordState.newPassword.length < 6) {
      toast.error("Password must be at least 6 characters long.");
      return;
    }

    setIsSavingPassword(true);
    try {
      const supabase = createClient();
      // Updates the authenticated user's password directly in Supabase Auth
      const { error } = await supabase.auth.updateUser({
        password: passwordState.newPassword,
      });

      if (error) {
        toast.error(error.message || "Failed to update password. Please try again.");
      } else {
        toast.success("Password updated successfully in Supabase Auth!", {
          description: "Your new password is now active. Use it on your next login.",
        });
        setPasswordState({ newPassword: "", confirmPassword: "" });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unexpected error updating password";
      toast.error(msg);
    } finally {
      setIsSavingPassword(false);
    }
  };

  // Require Supabase password re-verification before unlocking settings
  if (!unlocked) {
    return <PasswordVerifyGate onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              Account &amp; System Settings
            </h1>
            <span className="px-3 py-1 rounded-[4px] bg-[var(--ds-success-subtle)] text-[var(--ds-success)] text-xs font-semibold border border-[var(--ds-border)] inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-[4px] bg-emerald-400 animate-pulse" />
              Clearance Granted
            </span>
          </div>
          <p className="text-xs md:text-sm text-muted-foreground mt-1">
            Manage your personal administrative profile, security policies, and consultancy brand identity.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setUnlocked(false)}
            className="rounded-[8px] border-[var(--ds-border)] hover:border-[var(--ds-border)] text-xs flex items-center gap-1.5 h-9 text-muted-foreground hover:text-foreground"
            title="Lock settings clearance"
          >
            <Lock className="h-3.5 w-3.5 text-primary" /> Lock Clearance
          </Button>

          {/* Live Profile Badge */}
          <div className="flex items-center gap-2.5 p-1.5 px-3 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
            <div className="h-8 w-8 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-primary/30 flex items-center justify-center font-bold text-xs text-primary shrink-0">
              {profile.name ? profile.name.slice(0, 2).toUpperCase() : "AD"}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-foreground truncate max-w-[130px]">
                {profile.name}
              </span>
              <span className="text-[10px] text-primary font-semibold">
                {profile.role}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Form */}
      <Card className="border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <CardHeader className="pb-4 border-b border-[var(--ds-border)] bg-[var(--ds-bg)]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-[8px] bg-primary/10 border border-primary/20 text-primary">
              <User className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Administrative Profile
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Alterations update your dashboard greeting, topbar identification, and staff signatures.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs font-semibold text-foreground">
                  Full Name / Display Name *
                </Label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    id="name"
                    name="name"
                    required
                    value={formState.name}
                    onChange={handleChange}
                    className="pl-9 h-10 rounded-[8px] text-xs bg-[var(--ds-bg)] border-[var(--ds-border)] text-foreground focus:border-primary/50"
                    placeholder="e.g. Hatim Suttar"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                  Email Address *
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={formState.email}
                    onChange={handleChange}
                    className="pl-9 h-10 rounded-[8px] text-xs bg-[var(--ds-bg)] border-[var(--ds-border)] text-foreground focus:border-primary/50"
                    placeholder="e.g. hatim@pathwayeducation.com"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="role" className="text-xs font-semibold text-foreground">
                  Administrative Role
                </Label>
                <div className="relative">
                  <Shield className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    id="role"
                    name="role"
                    value={formState.role}
                    readOnly
                    disabled
                    title="Administrative role is managed in the database"
                    className="pl-9 h-10 rounded-[8px] text-xs bg-[var(--ds-bg)] border-[var(--ds-border)] text-muted-foreground cursor-not-allowed"
                    placeholder="Owner"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-xs font-semibold text-foreground">
                  Phone Number
                </Label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    id="phone"
                    name="phone"
                    value={formState.phone}
                    onChange={handleChange}
                    className="pl-9 h-10 rounded-[8px] text-xs bg-[var(--ds-bg)] border-[var(--ds-border)] text-foreground focus:border-primary/50"
                    placeholder="e.g. +91 98765 43210"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="company" className="text-xs font-semibold text-foreground">
                  Consultancy Brand
                </Label>
                <div className="relative">
                  <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    id="company"
                    name="company"
                    value={formState.company}
                    onChange={handleChange}
                    className="pl-9 h-10 rounded-[8px] text-xs bg-[var(--ds-bg)] border-[var(--ds-border)] text-foreground focus:border-primary/50"
                    placeholder="e.g. Pathway Education Consultancy"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 flex justify-end border-t border-[var(--ds-border)]">
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-[8px] text-xs px-5 h-10 flex items-center gap-2"
              >
                <Save className="h-3.5 w-3.5" />
                {isSaving ? "Saving Alterations..." : "Save Profile Alterations"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Security & Password */}
      <Card className="border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <CardHeader className="pb-4 border-b border-[var(--ds-border)] bg-[var(--ds-bg)]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-[8px] bg-[var(--ds-warning-subtle)] border border-[var(--ds-border)] text-[var(--ds-warning)]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Security &amp; Authentication
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Directly updates your encrypted Supabase Auth credentials. Use the updated password on your next login.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="newPassword" className="text-xs font-semibold text-foreground">
                  New Password
                </Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showNew ? "text" : "password"}
                    value={passwordState.newPassword}
                    onChange={(e) =>
                      setPasswordState({ ...passwordState, newPassword: e.target.value })
                    }
                    className="h-10 rounded-[8px] text-xs bg-[var(--ds-bg)] border-[var(--ds-border)] text-foreground pr-10 focus:border-primary/50"
                    placeholder="Enter at least 6 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    tabIndex={-1}
                  >
                    {showNew ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword" className="text-xs font-semibold text-foreground">
                  Confirm New Password
                </Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirm ? "text" : "password"}
                    value={passwordState.confirmPassword}
                    onChange={(e) =>
                      setPasswordState({ ...passwordState, confirmPassword: e.target.value })
                    }
                    className="h-10 rounded-[8px] text-xs bg-[var(--ds-bg)] border-[var(--ds-border)] text-foreground pr-10 focus:border-primary/50"
                    placeholder="Re-enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Password match indicator */}
            {passwordState.newPassword && passwordState.confirmPassword && (
              <p
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  passwordState.newPassword === passwordState.confirmPassword
                    ? "text-[var(--ds-success)]"
                    : "text-destructive"
                }`}
              >
                {passwordState.newPassword === passwordState.confirmPassword ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" /> Passwords match
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5" /> Passwords do not match
                  </>
                )}
              </p>
            )}

            <div className="pt-3 flex justify-end border-t border-[var(--ds-border)]">
              <Button
                type="submit"
                disabled={
                  isSavingPassword ||
                  !passwordState.newPassword ||
                  passwordState.newPassword !== passwordState.confirmPassword
                }
                variant="outline"
                className="font-semibold rounded-[8px] text-xs px-5 h-10 border-[var(--ds-border)] hover:border-[var(--ds-border)] bg-[var(--ds-bg)] text-foreground hover:bg-[var(--ds-bg)]"
              >
                {isSavingPassword ? "Updating Password in Supabase..." : "Update Password"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
