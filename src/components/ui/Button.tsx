import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost";
  size?: "sm" | "md" | "lg";
  href?: string;
  className?: string;
  children: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", href, children, ...props }, ref) => {
    const baseStyles =
      "inline-flex items-center justify-center rounded-[3px] font-sans font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pathway-green)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50";

    const variants = {
      primary:
        "bg-[var(--pathway-green)] text-[var(--bg-ivory)] border border-[var(--pathway-green)] hover:bg-[var(--court)] hover:border-[var(--court)]",
      secondary:
        "bg-[var(--court)] text-[var(--bg-ivory)] border border-[var(--court)] hover:bg-[var(--pathway-green)] hover:border-[var(--pathway-green)]",
      outline:
        "border border-[rgba(10,23,16,0.28)] text-[var(--court)] bg-transparent hover:bg-[var(--court)] hover:text-[var(--bg-ivory)] hover:border-[var(--court)]",
      ghost: "text-[var(--pathway-green)] hover:bg-[var(--pathway-green-soft)]",
    };

    const sizes = {
      sm: "h-9 px-4 text-xs",
      md: "h-[46px] px-6 text-sm",
      lg: "h-12 px-8 text-[15px]",
    };

    const classes = cn(baseStyles, variants[variant], sizes[size], className);

    if (href) {
      return (
        <Link href={href} className={classes}>
          {children}
        </Link>
      );
    }

    return (
      <button ref={ref} className={classes} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
