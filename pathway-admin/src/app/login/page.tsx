import { Suspense } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sign In | Pathway Education CRM",
  description: "Owner portal for Pathway Education Consultancy.",
};

export default function LoginPage() {
  return (
    <AuthShell
      belowCard={
        <Link
          href="/forgot-password"
          className="text-[12.5px] font-medium text-white/75 hover:text-white underline-offset-4 hover:underline transition-colors"
        >
          Forgot password?
        </Link>
      }
    >
      <Suspense fallback={<div className="h-[172px]" aria-hidden="true" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
