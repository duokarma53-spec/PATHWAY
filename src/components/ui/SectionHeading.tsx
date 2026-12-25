import { cn } from "@/lib/utils";
import React from "react";
import { EditorialKicker } from "./EditorialPrimitives";

interface SectionHeadingProps {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  tone?: "light" | "dark";
  className?: string;
  align?: "left" | "center";
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  tone = "light",
  className,
  align = "center",
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        align === "center" ? "items-center text-center" : "items-start text-left",
        className
      )}
    >
      {eyebrow && <EditorialKicker tone={tone}>{eyebrow}</EditorialKicker>}
      <h2
        className={cn(
          "font-serif font-normal leading-[1.09] tracking-[-0.018em]",
          tone === "dark" ? "text-[var(--bg-ivory)]" : "text-[var(--court)]"
        )}
      >
        {title}
      </h2>
      {subtitle && (
        <p
          className={cn(
            "max-w-[52ch] text-[clamp(15.5px,1.25vw,18px)] leading-[1.64] font-sans",
            tone === "dark" ? "text-[rgba(243,238,228,0.8)]" : "text-[rgba(10,23,16,0.78)]"
          )}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
