"use client";

import React from "react";

export function ContactDock() {
  return (
    <div className="dock lit" aria-label="Quick contact">
      <a
        href="tel:+917506284722"
        aria-label="Call us"
        style={{ "--c": "#B4232A" } as React.CSSProperties}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
        </svg>
        <span>Call us</span>
      </a>

      <a
        href="https://wa.me/919409161562"
        aria-label="WhatsApp"
        style={{ "--c": "#1F8F52" } as React.CSSProperties}
        target="_blank"
        rel="noopener noreferrer"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z" />
          <path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l.8-1.6-2.3-1-.9.9c-1.2-.5-2.1-1.4-2.6-2.6l.9-.9-1-2.3z" />
        </svg>
        <span>WhatsApp</span>
      </a>

      <a
        href="/#enquiry"
        aria-label="Send an enquiry"
        style={{ "--c": "#46607E" } as React.CSSProperties}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
        <span>Send an enquiry</span>
      </a>

      <a
        href="https://www.instagram.com/pathwayeduconsultancy"
        aria-label="Instagram"
        style={{ "--c": "#A8327E" } as React.CSSProperties}
        target="_blank"
        rel="noopener noreferrer"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.3" cy="6.7" r=".6" />
        </svg>
        <span>Instagram</span>
      </a>
    </div>
  );
}
