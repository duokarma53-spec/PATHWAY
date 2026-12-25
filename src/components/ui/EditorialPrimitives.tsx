import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface EditorialKickerProps {
  children: React.ReactNode;
  tone?: "light" | "dark";
  className?: string;
}

/**
 * Shared uppercase eyebrow identifier with Pathway forest-green or sage hairline accent.
 */
export function EditorialKicker({
  children,
  tone = "light",
  className,
}: EditorialKickerProps) {
  return (
    <span className={cn("pw-kicker", tone === "dark" && "is-dark", className)}>
      {children}
    </span>
  );
}

interface EditorialActionLinkProps {
  href: string;
  children: React.ReactNode;
  variant?: "inline" | "boxed";
  tone?: "light" | "dark";
  external?: boolean;
  className?: string;
}

/**
 * Unified editorial navigation & article action ("Read full update ->" or boxed section CTA).
 */
export function EditorialActionLink({
  href,
  children,
  variant = "inline",
  tone = "light",
  external = false,
  className,
}: EditorialActionLinkProps) {
  const classes = cn(
    variant === "inline" ? "pw-read-link" : "editorial-action",
    tone === "dark" && "is-dark",
    className
  );

  const inner = (
    <>
      <span>{children}</span>
      <ArrowRight size={15} aria-hidden="true" />
    </>
  );

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {inner}
      </a>
    );
  }

  if (href.startsWith("#")) {
    return (
      <a href={href} className={classes}>
        {inner}
      </a>
    );
  }

  return (
    <Link href={href} className={classes}>
      {inner}
    </Link>
  );
}
