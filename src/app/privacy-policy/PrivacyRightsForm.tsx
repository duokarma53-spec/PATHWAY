"use client";

import React, { useEffect, useState } from "react";

export function PrivacyRightsForm() {
  const [challengeToken, setChallengeToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "error"; text: string } | null>(null);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
    <form className="pw-form" onSubmit={handleSubmit} style={{ marginTop: "32px" }}>
      <fieldset>
        <legend>Submit a Data Rights or Consent Withdrawal Request</legend>

        <div aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1, overflow: "hidden" }}>
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(e) => setForm({ ...form, website: e.target.value })}
          />
        </div>

        <label className="full">
          Request type *
          <select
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
        </label>

        <label>
          Full name *
          <input
            type="text"
            required
            maxLength={120}
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
          />
        </label>

        <label>
          Phone number
          <input
            type="tel"
            maxLength={25}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
        </label>

        <label className="full">
          Email address
          <input
            type="email"
            maxLength={180}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </label>

        <label className="full">
          Request details *
          <textarea
            required
            rows={3}
            maxLength={1200}
            placeholder="Describe which enquiry or contact details this request covers..."
            value={form.details}
            onChange={(e) => setForm({ ...form, details: e.target.value })}
          />
        </label>

        <div className="full actions" style={{ marginTop: "8px" }}>
          <button type="submit" className="btn main" disabled={submitting || !challengeToken}>
            {submitting ? "Submitting..." : "Submit Privacy Request"}
          </button>
        </div>
      </fieldset>

      {status && (
        <p role="status" className={`status ${status.type === "error" ? "status-error" : "status-ok"}`}>
          {status.text}
        </p>
      )}
    </form>
  );
}
