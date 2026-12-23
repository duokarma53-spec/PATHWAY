import * as React from "react";

interface AuthShellProps {
  heading: string;
  children: React.ReactNode;
}

export function AuthShell({ heading, children }: AuthShellProps) {
  return (
    <div className="auth-canvas">
      <div className="auth-arc-glow" aria-hidden="true" />

      <main className="auth-card" aria-label={heading}>
        {/* 1. Pathway logo (readable and uncropped) */}
        <div className="mb-5">
          <div className="inline-flex items-center justify-center rounded-[8px] bg-white px-3 h-[76px] w-[184px] overflow-hidden shadow-sm">
            <img
              src="/images/logo.png"
              alt="Pathway Education Consultancy"
              width={168}
              height={168}
              className="w-[168px] h-[168px] max-w-none object-contain shrink-0 block"
            />
          </div>
        </div>

        {/* 2. Heading */}
        <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-white leading-tight mb-5">
          {heading}
        </h1>

        {children}

        {/* 7. Copyright */}
        <p className="mt-6 text-center text-[12px] text-[#9A9AA3] leading-normal">
          &copy; Pathway Education Consultancy
        </p>
      </main>
    </div>
  );
}
