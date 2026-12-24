import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Log in | Pathway Education CRM",
  description: "Owner portal for Pathway Education Consultancy.",
};

export default function LoginPage() {
  return (
    <AuthShell heading="Welcome back">
      <Suspense fallback={<div className="h-[248px]" aria-hidden="true" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
