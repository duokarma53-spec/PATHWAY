"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CONSENT_TEXT_ENQUIRY,
  GUARDIAN_CONSENT_TEXT,
  MARKETING_CONSENT_TEXT,
  POLICY_VERSION,
} from "@/lib/policy-content";
import { PrivacyPolicyReaderModal } from "@/components/ui/PrivacyPolicyReaderModal";

const SERVICE_OPTIONS = [
  "University selection",
  "Application guidance",
  "Overseas education",
  "Visa assistance",
  "Pre-departure support",
  "Medical admissions",
  "Not decided yet",
];

function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `enq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function EnquirySection() {
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policyAcknowledged, setPolicyAcknowledged] = useState(false);
  const [challengeToken, setChallengeToken] = useState("");
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const readPolicyBtnRef = useRef<HTMLButtonElement>(null);

  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    interestedService: "Overseas education",
    message: "",
    isUnder18: false,
    guardianName: "",
    guardianRelationship: "Parent",
    guardianConsent: false,
    privacyConsent: false,
    marketingConsent: false,
    website: "", // honeypot
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const refreshSecurityChallenge = async () => {
    setIdempotencyKey(createIdempotencyKey());
    try {
      const res = await fetch("/api/enquiry/challenge", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { token?: string; turnstileSiteKey?: string | null };
        if (data.token) setChallengeToken(data.token);
        if (data.turnstileSiteKey) setTurnstileSiteKey(data.turnstileSiteKey);
      }
    } catch {
      // Handled smoothly on submit
    }
  };

  useEffect(() => {
    refreshSecurityChallenge();
  }, []);

  const handleAcknowledgePolicy = () => {
    setPolicyAcknowledged(true);
    setPolicyModalOpen(false);
    requestAnimationFrame(() => readPolicyBtnRef.current?.focus());
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (formData.fullName.trim().length < 2) {
      errs.fullName = "Please enter your full name.";
    }
    const digits = formData.phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) {
      errs.phone = "Please enter a valid phone or WhatsApp number.";
    }
    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = "Please enter a valid email address.";
    }
    if (formData.isUnder18) {
      if (formData.guardianName.trim().length < 2) {
        errs.guardianName = "Parent or legal guardian full name is required.";
      }
      if (!formData.guardianConsent) {
        errs.guardianConsent = "Verifiable parent or guardian consent is required.";
      }
    }
    if (!formData.privacyConsent) {
      errs.privacyConsent = "Please read and accept the Privacy Policy to continue.";
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    setStatus(null);

    try {
      const formEl = e.currentTarget;
      const turnstileEl = formEl.querySelector<HTMLInputElement>(
        'input[name="cf-turnstile-response"]'
      );

      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.fullName.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          interestedService: formData.interestedService,
          message: formData.message.trim(),
          privacyConsent: formData.privacyConsent,
          marketingConsent: formData.marketingConsent,
          policyVersion: POLICY_VERSION,
          policyAcknowledged,
          isUnder18: formData.isUnder18,
          guardianName: formData.isUnder18 ? formData.guardianName.trim() : undefined,
          guardianRelationship: formData.isUnder18 ? formData.guardianRelationship : undefined,
          guardianConsent: formData.isUnder18 ? formData.guardianConsent : false,
          challengeToken,
          turnstileToken: turnstileEl?.value || undefined,
          idempotencyKey,
          website: formData.website,
        }),
      });

      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        setStatus({
          type: "error",
          text:
            data.error ||
            "Unable to submit right now. Please call +91 75062 84722 or WhatsApp +91 94091 61562.",
        });
        return;
      }

      setFormData({
        fullName: "",
        phone: "",
        email: "",
        interestedService: "Overseas education",
        message: "",
        isUnder18: false,
        guardianName: "",
        guardianRelationship: "Parent",
        guardianConsent: false,
        privacyConsent: false,
        marketingConsent: false,
        website: "",
      });
      setPolicyAcknowledged(false);
      setFieldErrors({});
      setStatus({
        type: "ok",
        text: data.message || "Your enquiry has been received. A counsellor will contact you.",
      });
      await refreshSecurityChallenge();
    } catch {
      setStatus({
        type: "error",
        text: "Network error while sending. Please call +91 75062 84722 or WhatsApp +91 94091 61562.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="enquiry" className="aura">
      <div className="split">
        <div>
          <span className="updates-kicker">Direct Counselling</span>
          <h2>Start a conversation</h2>
          <p className="lead">
            Share your contact details and what guidance you need. We collect only minimal details
            to reply—no documents or identity numbers are required online.
          </p>
          <dl className="pw-dl">
            <div>
              <dt>Ateka Chunawala</dt>
              <dd>
                <a href="tel:+917506284722">+91 75062 84722</a>
              </dd>
            </div>
            <div>
              <dt>Faizah Kutervaali (WhatsApp)</dt>
              <dd>
                <a href="https://wa.me/919409161562" target="_blank" rel="noopener noreferrer">
                  +91 94091 61562
                </a>
              </dd>
            </div>
            <div>
              <dt>Dahod office</dt>
              <dd>1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat</dd>
            </div>
          </dl>
        </div>

        <form noValidate id="enquiry-form" className="pw-form" onSubmit={handleSubmit}>
          <fieldset>
            <legend>Request a consultation</legend>

            {/* Honeypot (off-screen trap for automated bots) */}
            <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
              <label htmlFor="enq-website">Website</label>
              <input
                id="enq-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
              />
            </div>

            <label>
              Full name *
              <input
                type="text"
                required
                maxLength={120}
                placeholder="Student name"
                value={formData.fullName}
                onChange={(e) => {
                  setFormData({ ...formData, fullName: e.target.value });
                  if (fieldErrors.fullName) setFieldErrors({ ...fieldErrors, fullName: "" });
                }}
              />
              {fieldErrors.fullName && <span className="field-error">{fieldErrors.fullName}</span>}
            </label>

            <label>
              Contact number *
              <input
                type="tel"
                required
                maxLength={25}
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => {
                  setFormData({ ...formData, phone: e.target.value });
                  if (fieldErrors.phone) setFieldErrors({ ...fieldErrors, phone: "" });
                }}
              />
              {fieldErrors.phone && <span className="field-error">{fieldErrors.phone}</span>}
            </label>

            <label>
              Email address (optional)
              <input
                type="email"
                maxLength={180}
                placeholder="you@example.com"
                value={formData.email}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value });
                  if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: "" });
                }}
              />
              {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
            </label>

            <label>
              Interested service *
              <select
                value={formData.interestedService}
                onChange={(e) =>
                  setFormData({ ...formData, interestedService: e.target.value })
                }
              >
                {SERVICE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="full">
              Short enquiry message
              <textarea
                rows={3}
                maxLength={800}
                placeholder="Share the course, country, or exam question you would like to discuss..."
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              />
            </label>

            {/* Phase 6: Age-aware student protection */}
            <div className="full consent-block">
              <span className="consent-subheading">Applicant age confirmation *</span>
              <div className="age-options">
                <label className="consent-check-inline">
                  <input
                    type="radio"
                    name="ageGroup"
                    checked={!formData.isUnder18}
                    onChange={() =>
                      setFormData({
                        ...formData,
                        isUnder18: false,
                        guardianConsent: false,
                        guardianName: "",
                      })
                    }
                  />
                  <span>I am 18 years or older</span>
                </label>
                <label className="consent-check-inline">
                  <input
                    type="radio"
                    name="ageGroup"
                    checked={formData.isUnder18}
                    onChange={() => setFormData({ ...formData, isUnder18: true })}
                  />
                  <span>Student is under 18 years old</span>
                </label>
              </div>
            </div>

            {formData.isUnder18 && (
              <div className="full guardian-panel">
                <p className="guardian-note">
                  Verifiable parent or legal guardian consent is required before we process enquiries
                  for students under 18.
                </p>
                <div className="guardian-grid">
                  <label>
                    Parent / legal guardian name *
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="Guardian full name"
                      value={formData.guardianName}
                      onChange={(e) => {
                        setFormData({ ...formData, guardianName: e.target.value });
                        if (fieldErrors.guardianName)
                          setFieldErrors({ ...fieldErrors, guardianName: "" });
                      }}
                    />
                    {fieldErrors.guardianName && (
                      <span className="field-error">{fieldErrors.guardianName}</span>
                    )}
                  </label>
                  <label>
                    Relationship *
                    <select
                      value={formData.guardianRelationship}
                      onChange={(e) =>
                        setFormData({ ...formData, guardianRelationship: e.target.value })
                      }
                    >
                      <option value="Parent">Parent</option>
                      <option value="Legal Guardian">Legal Guardian</option>
                    </select>
                  </label>
                </div>
                <label className="consent-check-row" style={{ marginTop: "12px" }}>
                  <input
                    type="checkbox"
                    checked={formData.guardianConsent}
                    onChange={(e) => {
                      setFormData({ ...formData, guardianConsent: e.target.checked });
                      if (fieldErrors.guardianConsent)
                        setFieldErrors({ ...fieldErrors, guardianConsent: "" });
                    }}
                  />
                  <span>{GUARDIAN_CONSENT_TEXT}</span>
                </label>
                {fieldErrors.guardianConsent && (
                  <span className="field-error">{fieldErrors.guardianConsent}</span>
                )}
              </div>
            )}

            {/* Phase 5: Explicit Consent + Read Privacy Policy Trigger + Optional Marketing */}
            <div className="full consent-block">
              <div className="policy-action-bar">
                <button
                  ref={readPolicyBtnRef}
                  type="button"
                  className="read-more-btn"
                  onClick={() => setPolicyModalOpen(true)}
                >
                  Read Privacy Policy
                </button>
                {policyAcknowledged && (
                  <span className="official-badge">Policy summary acknowledged</span>
                )}
              </div>

              <label className="consent-check-row">
                <input
                  type="checkbox"
                  checked={formData.privacyConsent}
                  onChange={(e) => {
                    setFormData({ ...formData, privacyConsent: e.target.checked });
                    if (fieldErrors.privacyConsent)
                      setFieldErrors({ ...fieldErrors, privacyConsent: "" });
                  }}
                />
                <span>
                  {CONSENT_TEXT_ENQUIRY}{" "}
                  <Link href="/privacy-policy" className="policy-inline-link">
                    Open Privacy Policy
                  </Link>
                </span>
              </label>
              {fieldErrors.privacyConsent && (
                <span className="field-error">{fieldErrors.privacyConsent}</span>
              )}

              <label className="consent-check-row" style={{ marginTop: "10px" }}>
                <input
                  type="checkbox"
                  checked={formData.marketingConsent}
                  onChange={(e) =>
                    setFormData({ ...formData, marketingConsent: e.target.checked })
                  }
                />
                <span>{MARKETING_CONSENT_TEXT}</span>
              </label>
            </div>

            {turnstileSiteKey && (
              <div className="full">
                <div className="cf-turnstile" data-sitekey={turnstileSiteKey} />
              </div>
            )}

            <div className="full actions" style={{ marginTop: "6px" }}>
              <button type="submit" className="btn main" disabled={submitting || !challengeToken}>
                {submitting ? "Submitting..." : "Send enquiry"}
              </button>
            </div>
          </fieldset>

          {status && (
            <p
              role="status"
              className={`status ${status.type === "error" ? "status-error" : "status-ok"}`}
            >
              {status.text}
            </p>
          )}
        </form>
      </div>

      <PrivacyPolicyReaderModal
        open={policyModalOpen}
        onClose={() => {
          setPolicyModalOpen(false);
          requestAnimationFrame(() => readPolicyBtnRef.current?.focus());
        }}
        onAcknowledgeAndReturn={handleAcknowledgePolicy}
      />
    </section>
  );
}
