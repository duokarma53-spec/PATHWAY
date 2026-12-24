"use client";

import React, { useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

const DEST_MAPPING: Record<string, string> = {
  "United Kingdom": "United Kingdom",
  Canada: "Canada",
  "United States": "United States",
  Australia: "Australia",
  "India / Medical": "Not decided",
  "Not decided": "Not decided",
};

export function EnquirySection() {
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<string>("");
  const step1Ref = useRef<HTMLFieldSetElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [formData, setFormData] = useState({
    full_name: "",
    phone: "",
    email: "",
    city: "",
    qualification: "12th Standard",
    destination: "United Kingdom",
    intake: "Sep 2027",
    message: "",
  });

  const handleNext = () => {
    const fs1 = step1Ref.current;
    if (fs1) {
      const fields = Array.from(fs1.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select"));
      if (!fields.every((f) => f.reportValidity())) return;
    }
    setStep(2);
    setStatus("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      handleNext();
      return;
    }

    setSubmitting(true);
    setStatus("");

    try {
      const cleanDigits = formData.phone.replace(/\D/g, "");
      const safeEmail = formData.email.trim()
        ? formData.email.trim()
        : `${cleanDigits || "student" + Date.now()}@pathway-lead.com`;

      const { error } = await supabase.from("leads").insert([
        {
          full_name: formData.full_name.trim(),
          phone: formData.phone.trim(),
          email: safeEmail,
          city: formData.city.trim() || null,
          highest_qualification: formData.qualification,
          destination_country: DEST_MAPPING[formData.destination] || formData.destination,
          preferred_intake: formData.intake,
          source: "Website Inquiry",
          status: "New Inquiry",
          notes: JSON.stringify({
            city: formData.city.trim(),
            user_message: formData.message.trim(),
          }),
        },
      ]);

      if (error) throw error;

      setFormData({
        full_name: "",
        phone: "",
        email: "",
        city: "",
        qualification: "12th Standard",
        destination: "United Kingdom",
        intake: "Sep 2027",
        message: "",
      });
      setStep(1);
      setStatus("Sent. A counsellor will contact you.");
    } catch {
      setStatus("Could not send right now. Please WhatsApp +91 94091 61562 or call +91 75062 84722.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="enquiry" className="aura">
      <div className="split">
        <div>
          <h2>Start a conversation</h2>
          <p className="lead">
            Share where you are now and what you are aiming for. A counsellor in Dahod will reply
            with a clear next step.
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

        <form ref={formRef} id="enquiry-form" className="pw-form" onSubmit={handleSubmit}>
          <fieldset ref={step1Ref} hidden={step !== 1}>
            <legend>1. Your details</legend>
            <label>
              Full name
              <input
                type="text"
                required
                placeholder="Student name"
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              />
            </label>
            <label>
              Phone or WhatsApp
              <input
                type="tel"
                required
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </label>
            <label>
              Email (optional)
              <input
                type="email"
                placeholder="you@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </label>
            <label>
              City
              <input
                type="text"
                placeholder="Dahod"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              />
            </label>
            <label className="full">
              Current qualification
              <select
                value={formData.qualification}
                onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
              >
                <option value="12th Standard">12th Standard (HSC / CBSE / ISC)</option>
                <option value="Bachelor's Degree">Bachelor&apos;s Degree (Pursuing / Completed)</option>
                <option value="Diploma">Diploma / Polytechnic</option>
                <option value="Master's Degree">Master&apos;s Degree</option>
                <option value="10th Standard">10th Standard</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <div className="full actions" style={{ marginTop: "8px" }}>
              <button type="button" className="btn main" onClick={handleNext}>
                Continue
              </button>
            </div>
          </fieldset>

          <fieldset hidden={step !== 2}>
            <legend>2. Study plan</legend>
            <label>
              Destination
              <select
                value={formData.destination}
                onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
              >
                <option value="United Kingdom">United Kingdom</option>
                <option value="Canada">Canada</option>
                <option value="United States">United States</option>
                <option value="Australia">Australia</option>
                <option value="India / Medical">India / Medical admissions</option>
                <option value="Not decided">Not decided yet</option>
              </select>
            </label>
            <label>
              Target intake
              <select
                value={formData.intake}
                onChange={(e) => setFormData({ ...formData, intake: e.target.value })}
              >
                <option value="Sep 2027">September 2027</option>
                <option value="Jan 2027">January 2027</option>
                <option value="Sep 2026">September 2026</option>
                <option value="Flexible">Flexible / Need advice</option>
              </select>
            </label>
            <label className="full">
              Course or questions
              <textarea
                rows={3}
                placeholder="Course, marks, or anything you want to ask..."
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              />
            </label>
            <div className="full actions" style={{ marginTop: "8px" }}>
              <button type="button" className="btn" onClick={() => setStep(1)} disabled={submitting}>
                Back
              </button>
              <button type="submit" className="btn main" disabled={submitting}>
                {submitting ? "Sending..." : "Send enquiry"}
              </button>
            </div>
          </fieldset>

          {status && <p className="status">{status}</p>}
        </form>
      </div>
    </section>
  );
}
