"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  User,
  Phone,
  Mail,
  Briefcase,
  MessageSquare,
  MapPin,
  ChevronRight,
  ChevronDown,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import {
  CONSENT_TEXT_ENQUIRY,
  GUARDIAN_CONSENT_TEXT,
  MARKETING_CONSENT_TEXT,
  POLICY_VERSION,
} from "@/lib/policy-content";
import { PrivacyPolicyReaderModal } from "@/components/ui/PrivacyPolicyReaderModal";
import { EditorialKicker } from "@/components/ui/EditorialPrimitives";

const SERVICE_OPTIONS = [
  "Overseas education",
  "University selection",
  "Application guidance",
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

function WhatsAppSolidIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.49 15l-1.08 3.96 4.06-1.06A9.92 9.92 0 0 0 12.04 22c5.48 0 9.94-4.46 9.94-9.95A9.94 9.94 0 0 0 12.04 2zm5.79 14.12c-.24.68-1.42 1.3-1.97 1.37-.51.07-1.15.1-1.85-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.33.02.52-.1.2-.15.32-.3.49-.15.18-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.66 2.06 1.14 1.02 2.11 1.34 2.41 1.49.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.34.07.12.07.72-.17 1.4z" />
    </svg>
  );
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
      errs.phone = "Please enter a valid contact number.";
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
      errs.privacyConsent = "Please read and agree to the Privacy Policy before submitting.";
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
            "Please wait a few minutes and re-submit the form.",
        });
        await refreshSecurityChallenge();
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
    <section id="enquiry" className="enquiry-showcase">
      <div className="enquiry-bg" aria-hidden="true" />
      <div className="enquiry-wash" aria-hidden="true" />

      <div className="enquiry-container">
        {/* Left Column — Matches Reference Image 1 */}
        <div className="enquiry-left">
          <EditorialKicker tone="dark">DIRECT COUNSELLING</EditorialKicker>
          <h2 className="enquiry-heading">
            Your next chapter
            <br />
            starts <em className="enquiry-heading-italic">here.</em>
          </h2>
          <p className="enquiry-intro">
            Tell us where you want to go and what you would like to achieve. Our counselling team
            will help you understand your options and take the next step with confidence.
          </p>

          <div className="enquiry-cards">
            <a className="enquiry-contact-card" href="tel:+917506284722">
              <span className="enq-card-icon outline" aria-hidden="true">
                <User size={19} strokeWidth={1.7} />
              </span>
              <span className="enq-card-body">
                <strong>Ateka Chunawala</strong>
                <small>
                  <Phone size={13} strokeWidth={1.8} aria-hidden="true" />
                  +91 75062 84722
                </small>
              </span>
              <ChevronRight size={18} className="enq-card-chevron" aria-hidden="true" />
            </a>

            <a
              className="enquiry-contact-card"
              href="https://wa.me/919409161562"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="enq-card-icon whatsapp" aria-hidden="true">
                <WhatsAppSolidIcon />
              </span>
              <span className="enq-card-body">
                <strong>Faizah Kutervadli (WhatsApp)</strong>
                <small>
                  <Phone size={13} strokeWidth={1.8} aria-hidden="true" />
                  +91 94091 61562
                </small>
              </span>
              <ChevronRight size={18} className="enq-card-chevron" aria-hidden="true" />
            </a>
          </div>

          <div className="enquiry-office">
            <MapPin size={20} strokeWidth={1.8} className="enq-office-pin" aria-hidden="true" />
            <div>
              <strong>Our Office</strong>
              <p>1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat.</p>
            </div>
          </div>
        </div>

        {/* Right Column — Dark Translucent Liquid-Glass Panel */}
        <form noValidate id="enquiry-form" className="enquiry-glass-form" onSubmit={handleSubmit}>
          <div className="enq-panel-accent" aria-hidden="true" />
          <h3 className="enq-form-title">Request a consultation</h3>
          <p className="enq-form-subtitle">Share a few details so our team can guide you.</p>

          {/* Honeypot */}
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: "-9999px",
              width: 1,
              height: 1,
              overflow: "hidden",
            }}
          >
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

          <div className="enq-grid">
            <div className="enq-field">
              <label htmlFor="enq-fullname">Full name *</label>
              <div className={`enq-input-wrap ${fieldErrors.fullName ? "is-invalid" : ""}`}>
                <User size={16} strokeWidth={1.7} className="enq-field-icon" aria-hidden="true" />
                <input
                  id="enq-fullname"
                  type="text"
                  required
                  maxLength={120}
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  placeholder="Enter your full name"
                  value={formData.fullName}
                  onChange={(e) => {
                    setFormData({ ...formData, fullName: e.target.value });
                    if (fieldErrors.fullName) setFieldErrors({ ...fieldErrors, fullName: "" });
                  }}
                />
              </div>
              {fieldErrors.fullName && (
                <span className="enq-error-msg" role="alert">{fieldErrors.fullName}</span>
              )}
            </div>

            <div className="enq-field">
              <label htmlFor="enq-phone">Contact number *</label>
              <div className={`enq-input-wrap ${fieldErrors.phone ? "is-invalid" : ""}`}>
                <Phone size={16} strokeWidth={1.7} className="enq-field-icon" aria-hidden="true" />
                <input
                  id="enq-phone"
                  type="tel"
                  required
                  maxLength={25}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  placeholder="+91 98765 43210"
                  value={formData.phone}
                  onChange={(e) => {
                    setFormData({ ...formData, phone: e.target.value });
                    if (fieldErrors.phone) setFieldErrors({ ...fieldErrors, phone: "" });
                  }}
                />
              </div>
              {fieldErrors.phone && (
                <span className="enq-error-msg" role="alert">{fieldErrors.phone}</span>
              )}
            </div>

            <div className="enq-field">
              <label htmlFor="enq-email">Email address (optional)</label>
              <div className={`enq-input-wrap ${fieldErrors.email ? "is-invalid" : ""}`}>
                <Mail size={16} strokeWidth={1.7} className="enq-field-icon" aria-hidden="true" />
                <input
                  id="enq-email"
                  type="email"
                  maxLength={180}
                  aria-invalid={Boolean(fieldErrors.email)}
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={(e) => {
                    setFormData({ ...formData, email: e.target.value });
                    if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: "" });
                  }}
                />
              </div>
              {fieldErrors.email && (
                <span className="enq-error-msg" role="alert">{fieldErrors.email}</span>
              )}
            </div>

            <div className="enq-field">
              <label htmlFor="enq-service">Interested service *</label>
              <div className="enq-input-wrap">
                <Briefcase
                  size={16}
                  strokeWidth={1.7}
                  className="enq-field-icon"
                  aria-hidden="true"
                />
                <select
                  id="enq-service"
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
                <ChevronDown
                  size={16}
                  strokeWidth={1.8}
                  className="enq-select-chevron"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="enq-field enq-full">
              <label htmlFor="enq-message">Short enquiry message</label>
              <div className="enq-input-wrap textarea-wrap">
                <MessageSquare
                  size={16}
                  strokeWidth={1.7}
                  className="enq-field-icon top"
                  aria-hidden="true"
                />
                <textarea
                  id="enq-message"
                  rows={3}
                  maxLength={800}
                  placeholder="Share the course, country, or exam question you would like to discuss..."
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Age Confirmation */}
          <div className="enq-age-section">
            <div className="enq-age-title">
              <span className="enq-green-dot" aria-hidden="true" />
              <span>Applicant age confirmation *</span>
            </div>
            <div className="enq-age-radios">
              <label className="enq-radio-label">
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
              <label className="enq-radio-label">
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
            <div className="enq-guardian-box">
              <p className="enq-guardian-note">
                Verifiable parent or legal guardian consent is required before we process enquiries
                for students under 18.
              </p>
              <div className="enq-grid">
                <div className="enq-field">
                  <label htmlFor="enq-guardian-name">Parent / legal guardian name *</label>
                  <div className={`enq-input-wrap ${fieldErrors.guardianName ? "is-invalid" : ""}`}>
                    <User
                      size={16}
                      strokeWidth={1.7}
                      className="enq-field-icon"
                      aria-hidden="true"
                    />
                    <input
                      id="enq-guardian-name"
                      type="text"
                      maxLength={120}
                      aria-invalid={Boolean(fieldErrors.guardianName)}
                      placeholder="Guardian full name"
                      value={formData.guardianName}
                      onChange={(e) => {
                        setFormData({ ...formData, guardianName: e.target.value });
                        if (fieldErrors.guardianName)
                          setFieldErrors({ ...fieldErrors, guardianName: "" });
                      }}
                    />
                  </div>
                  {fieldErrors.guardianName && (
                    <span className="enq-error-msg" role="alert">{fieldErrors.guardianName}</span>
                  )}
                </div>

                <div className="enq-field">
                  <label htmlFor="enq-guardian-rel">Relationship *</label>
                  <div className="enq-input-wrap">
                    <select
                      id="enq-guardian-rel"
                      className="no-left-icon"
                      value={formData.guardianRelationship}
                      onChange={(e) =>
                        setFormData({ ...formData, guardianRelationship: e.target.value })
                      }
                    >
                      <option value="Parent">Parent</option>
                      <option value="Legal Guardian">Legal Guardian</option>
                    </select>
                    <ChevronDown
                      size={16}
                      strokeWidth={1.8}
                      className="enq-select-chevron"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>

              <label className="enq-checkbox-row" style={{ marginTop: "12px" }}>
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
                <span className="enq-error-msg">{fieldErrors.guardianConsent}</span>
              )}
            </div>
          )}

          {/* Policy Reader & Checkboxes */}
          <div className="enq-consent-area">
            <div className="enq-policy-row">
              <button
                ref={readPolicyBtnRef}
                type="button"
                className="enq-read-policy-btn"
                onClick={() => setPolicyModalOpen(true)}
              >
                <span>Read Privacy Policy</span>
                <ExternalLink size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
              {policyAcknowledged && (
                <span className="enq-acknowledged-tag">Policy summary acknowledged</span>
              )}
            </div>

            <label className="enq-checkbox-row">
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
                <Link href="/privacy-policy" className="enq-green-link">
                  Open Privacy Policy <ExternalLink size={12} aria-hidden="true" />
                </Link>
              </span>
            </label>
            {fieldErrors.privacyConsent && (
              <span className="enq-error-msg">{fieldErrors.privacyConsent}</span>
            )}

            <label className="enq-checkbox-row" style={{ marginTop: "10px" }}>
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
            <div style={{ marginTop: "14px" }}>
              <div className="cf-turnstile" data-sitekey={turnstileSiteKey} />
            </div>
          )}

          <button
            type="submit"
            className="enq-submit-btn"
            disabled={submitting || !challengeToken}
          >
            <span>{submitting ? "Submitting..." : "Submit Enquiry"}</span>
            <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
          </button>

          {status && (
            <p
              role="status"
              className={`enq-status-msg ${status.type === "error" ? "is-error" : "is-ok"}`}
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
