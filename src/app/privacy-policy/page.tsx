import type { Metadata } from "next";
import React from "react";
import { POLICY_LAST_UPDATED, POLICY_SECTIONS, POLICY_VERSION } from "@/lib/policy-content";
import { PrivacyRightsForm } from "./PrivacyRightsForm";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Protection | Pathway Education Consultancy",
  description:
    "How Pathway Education Consultancy collects, processes, protects, retains, and allows correction or deletion of student and parent enquiry data.",
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <section className="aura" style={{ paddingTop: "clamp(130px, 18vh, 200px)" }}>
        <div className="policy-doc">
          <span className="updates-kicker">Privacy &amp; Data Protection</span>
          <h1 style={{ fontSize: "clamp(34px, 4.4vw, 60px)" }}>Privacy Policy</h1>
          <p className="lead" style={{ marginTop: "14px" }}>
            Version {POLICY_VERSION} · Last updated {POLICY_LAST_UPDATED}
          </p>

          <nav className="policy-toc" aria-label="Privacy policy table of contents">
            <h2>Contents</h2>
            <ul>
              {POLICY_SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`}>{s.title}</a>
                </li>
              ))}
              <li>
                <a href="#rights-request">11. Data Rights &amp; Consent Withdrawal Form</a>
              </li>
            </ul>
          </nav>

          <div className="policy-sections">
            {POLICY_SECTIONS.map((section) => (
              <article key={section.id} id={section.id} className="policy-article">
                <h2>{section.title}</h2>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </article>
            ))}
          </div>

          <div id="rights-request" className="policy-article" style={{ marginTop: "48px" }}>
            <h2>11. Data Rights &amp; Consent Withdrawal Form</h2>
            <p>
              Use this form to withdraw consent, request access or correction, request deletion of
              submitted enquiry data, or raise a privacy concern with our Dahod office.
            </p>
            <PrivacyRightsForm />
          </div>
        </div>
      </section>
    </>
  );
}
