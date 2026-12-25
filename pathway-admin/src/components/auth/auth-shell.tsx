import * as React from "react";

interface AuthShellProps {
  heading?: string;
  children: React.ReactNode;
  belowCard?: React.ReactNode;
}

function PathwayEmblemMark() {
  return (
    <svg
      width="68"
      height="66"
      viewBox="0 0 120 116"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="auth-emblem"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pathwayEmblemGrad" x1="20" y1="6" x2="108" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="48%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#84CC72" />
        </linearGradient>
      </defs>
      {/* Left/Main wing + Right wing separated by the winding white pathway */}
      <path
        d="M50 8H70L114 108H76C72 95 66 84 56 77C46 70 32 72 19 88L50 8Z"
        fill="url(#pathwayEmblemGrad)"
      />
      <path
        d="M62 63C50 56 36 58 24 72L6 108H41C48 93 58 84 71 80C66 73 63 68 62 63Z"
        fill="url(#pathwayEmblemGrad)"
      />
      {/* Clean winding road cutout in crisp white */}
      <path
        d="M17 108C28 84 48 69 74 63C85 60 91 53 77 45C68 40 58 37 52 33C59 35 72 38 82 44C99 54 90 67 74 72C53 78 41 91 34 108H17Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function AuthShell({ heading, children, belowCard }: AuthShellProps) {
  return (
    <div className="auth-canvas">
      <div className="auth-backdrop-scrim" aria-hidden="true" />

      <div className="auth-center-stage">
        <div className="auth-brand-stack">
          <PathwayEmblemMark />
          {heading ? (
            <div className="auth-brand-name">PATHWAY</div>
          ) : (
            <h1 className="auth-brand-name">PATHWAY</h1>
          )}
          <div className="auth-brand-sub">Education Consultancy</div>
          <p className="auth-brand-tagline">Your journey. Your future. Your pathway.</p>
        </div>

        <main className="auth-card" aria-label={heading || "Sign in"}>
          {heading && (
            <h1 className="text-[20px] font-semibold text-white text-center tracking-[-0.01em] mb-4">
              {heading}
            </h1>
          )}
          {children}
        </main>

        {belowCard && <div className="mt-3.5 text-center">{belowCard}</div>}
      </div>

      <footer className="auth-footer">
        <div className="auth-footer-rule-row">
          <span className="auth-footer-line" aria-hidden="true" />
          <span className="auth-footer-credit">
            Software developed &amp; provided by <strong>DuoKarma</strong>
          </span>
          <span className="auth-footer-line right" aria-hidden="true" />
        </div>
        <span className="auth-footer-copy">&copy; 2026 DuoKarma. All rights reserved.</span>
      </footer>
    </div>
  );
}
