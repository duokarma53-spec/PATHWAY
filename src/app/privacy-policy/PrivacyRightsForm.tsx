"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, AlertCircle } from "lucide-react";

export function PrivacyRightsForm() {
  const [challengeToken, setChallengeToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    requestType: "deletion",
    fullName: "",
    email: "",
    phone: "",
    details: "",
    website: "",
  });

  useEffect(() => {
    fetch("/api/enquiry/challenge", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.token) setChallengeToken(d.token);
      })
      .catch(() => {});
  }, []);

  const clearError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};

    const cleanName = form.fullName.trim();
    const cleanEmail = form.email.trim();
    const cleanPhone = form.phone.trim();
    const cleanDetails = form.details.trim();

    if (cleanName.length < 2) {
      errors.fullName = "Please enter your full name.";
    }
    if (!cleanEmail && cleanPhone.replace(/\D/g, "").length < 7) {
      errors.phone = "Please provide an email address or phone number so we can verify your request.";
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = "Please enter a valid email address.";
    }
    if (cleanDetails.length < 5) {
      errors.details = "Please briefly describe which enquiry or contact details this request covers.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setStatus(null);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    setStatus(null);

    try {
      const res = await fetch("/api/privacy-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, challengeToken }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; message?: string };
      if (!res.ok || !data.ok) {
        setStatus({ type: "error", text: data.error || "Unable to submit request right now." });
        return;
      }
      setForm({
        requestType: "deletion",
        fullName: "",
        email: "",
        phone: "",
        details: "",
        website: "",
      });
      setStatus({ type: "ok", text: data.message || "Privacy request submitted." });
    } catch {
      setStatus({
        type: "error",
        text: "Network error. Please email pathwayeduconsultancy53@gmail.com directly.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="privacy-rights-form" noValidate onSubmit={handleSubmit}>
      <fieldset className="privacy-rights-fieldset">
        <legend className="privacy-rights-legend">
          Submit a Data Rights or Consent Withdrawal Request
        </legend>

        <div
          aria-hidden="true"
          style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}
        >
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(e) => setForm({ ...form, website: e.target.value })}
          />
        </div>

        <div className="privacy-field full">
          <label htmlFor="privacy-request-type">Request type *</label>
          <div className="privacy-select-wrap">
            <select
              id="privacy-request-type"
              value={form.requestType}
              onChange={(e) => setForm({ ...form, requestType: e.target.value })}
            >
              <option value="deletion">Delete my enquiry data (Erasure)</option>
              <option value="consent_withdrawal">Withdraw processing consent</option>
              <option value="marketing_unsubscribe">Unsubscribe from optional communications</option>
              <option value="correction">Correct or update my contact information</option>
              <option value="access">Request summary of information submitted</option>
              <option value="grievance">File a privacy grievance</option>
            </select>
            <ChevronDown size={16} className="privacy-select-chevron" aria-hidden="true" />
          </div>
        </div>

        <div className="privacy-field">
          <label htmlFor="privacy-full-name">Full name *</label>
          <input
            id="privacy-full-name"
            type="text"
            required
            maxLength={120}
            placeholder="Your full name"
            aria-invalid={Boolean(fieldErrors.fullName)}
            value={form.fullName}
            onChange={(e) => {
              clearError("fullName");
              setForm({ ...form, fullName: e.target.value });
            }}
          />
          {fieldErrors.fullName && (
            <span className="field-error" role="alert">
              {fieldErrors.fullName}
            </span>
          )}
        </div>

        <div className="privacy-field">
          <label htmlFor="privacy-phone">Phone number</label>
          <input
            id="privacy-phone"
            type="tel"
            maxLength={25}
            placeholder="+91 98765 43210"
            aria-invalid={Boolean(fieldErrors.phone)}
            value={form.phone}
            onChange={(e) => {
              clearError("phone");
              setForm({ ...form, phone: e.target.value });
            }}
          />
          {fieldErrors.phone && (
            <span className="field-error" role="alert">
              {fieldErrors.phone}
            </span>
          )}
        </div>

        <div className="privacy-field full">
          <label htmlFor="privacy-email">Email address</label>
          <input
            id="privacy-email"
            type="email"
            maxLength={180}
            placeholder="you@example.com"
            aria-invalid={Boolean(fieldErrors.email)}
            value={form.email}
            onChange={(e) => {
              clearError("email");
              clearError("phone");
              setForm({ ...form, email: e.target.value });
            }}
          />
          {fieldErrors.email && (
            <span className="field-error" role="alert">
              {fieldErrors.email}
            </span>
          )}
        </div>

        <div className="privacy-field full">
          <label htmlFor="privacy-details">Request details *</label>
          <textarea
            id="privacy-details"
            required
            rows={4}
            maxLength={1200}
            placeholder="Describe which enquiry or contact details this request covers..."
            aria-invalid={Boolean(fieldErrors.details)}
            value={form.details}
            onChange={(e) => {
              clearError("details");
              setForm({ ...form, details: e.target.value });
            }}
          />
          {fieldErrors.details && (
            <span className="field-error" role="alert">
              {fieldErrors.details}
            </span>
          )}
        </div>

        <div className="privacy-form-actions full">
          <button
            type="submit"
            className="privacy-submit-btn"
            disabled={submitting || !challengeToken}
          >
            <span>{submitting ? "Submitting..." : "Submit Privacy Request"}</span>
            {!submitting && <ArrowRight size={15} aria-hidden="true" />}
          </button>
          <p className="privacy-form-note">
            Please provide either your email address or phone number used during your enquiry so we
            can verify your request.
          </p>
        </div>
      </fieldset>

      {status && (
        <div
          role="status"
          className={`privacy-status ${status.type === "error" ? "is-error" : "is-ok"}`}
        >
          {status.type === "error" ? (
            <AlertCircle size={17} aria-hidden="true" />
          ) : (
            <CheckCircle2 size={17} aria-hidden="true" />
          )}
          <span>{status.text}</span>
        </div>
      )}
    </form>
  );
}
