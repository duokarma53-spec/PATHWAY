"use client";

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { POLICY_LAST_UPDATED, POLICY_SECTIONS, POLICY_VERSION } from "@/lib/policy-content";

interface PrivacyPolicyReaderModalProps {
  open: boolean;
  onClose: () => void;
  onAcknowledgeAndReturn: () => void;
}

export function PrivacyPolicyReaderModal({
  open,
  onClose,
  onAcknowledgeAndReturn,
}: PrivacyPolicyReaderModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="policy-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="policy-modal-panel">
        <div className="policy-modal-header">
          <div>
            <span className="policy-meta">
              Version {POLICY_VERSION} · Last updated {POLICY_LAST_UPDATED}
            </span>
            <h3 id="policy-modal-title">Pathway Privacy Policy Summary</h3>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="cookie-btn secondary"
            onClick={onClose}
            aria-label="Close privacy policy summary"
          >
            Close
          </button>
        </div>

        <div className="policy-modal-body">
          {POLICY_SECTIONS.map((section) => (
            <div key={section.id} className="policy-modal-section">
              <h4>{section.title}</h4>
              {section.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          ))}
        </div>

        <div className="policy-modal-footer">
          <Link href="/privacy-policy" className="policy-inline-link" onClick={onClose}>
            Open full /privacy-policy page
          </Link>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button type="button" className="cookie-btn secondary" onClick={onClose}>
              Return to Form
            </button>
            <button
              type="button"
              className="cookie-btn primary"
              onClick={onAcknowledgeAndReturn}
            >
              Acknowledge Policy &amp; Return
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
