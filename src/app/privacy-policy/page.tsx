import type { Metadata } from "next";
import React from "react";
import { ArrowDownRight } from "lucide-react";
import { POLICY_LAST_UPDATED, POLICY_SECTIONS, POLICY_VERSION } from "@/lib/policy-content";
import { EditorialKicker } from "@/components/ui/EditorialPrimitives";
import { PrivacyRightsForm } from "./PrivacyRightsForm";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Protection | Pathway Education Consultancy",
  description:
    "How Pathway Education Consultancy collects, processes, protects, retains, and allows correction or deletion of student and parent enquiry data.",
};

function splitSectionHeading(rawTitle: string): { num: string; label: string } {
  const match = rawTitle.match(/^(\d+)\.\s+(.+)$/);
  if (!match) return { num: "", label: rawTitle };
  return {
    num: match[1].padStart(2, "0"),
    label: match[2],
  };
}

export default function PrivacyPolicyPage() {
  const tocItems = [
    ...POLICY_SECTIONS.map((s) => {
      const { num, label } = splitSectionHeading(s.title);
      return { id: s.id, num, label };
    }),
    {
      id: "rights-request",
      num: "11",
      label: "Data Rights & Consent Withdrawal Form",
    },
  ];

  return (
    <section className="privacy-page">
      <div className="privacy-doc-shell">
        {/* Editorial Masthead */}
        <header className="privacy-masthead">
          <EditorialKicker>Privacy &amp; Data Protection</EditorialKicker>
          <h1 className="privacy-h1">Privacy Policy</h1>
          <div className="privacy-meta-bar">
            <span>Version {POLICY_VERSION}</span>
            <span className="privacy-meta-sep" aria-hidden="true" />
            <span>Last updated {POLICY_LAST_UPDATED}</span>
            <span className="privacy-meta-sep" aria-hidden="true" />
            <span>Pathway Education Consultancy</span>
          </div>
        </header>

        {/* Two-Column Table of Contents */}
        <nav className="privacy-toc-panel" aria-label="Privacy policy table of contents">
          <div className="privacy-toc-header">
            <h2>Contents</h2>
            <span>Select any section to jump directly</span>
          </div>
          <ol className="privacy-toc-grid">
            {tocItems.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`} className="privacy-toc-link">
                  <span className="privacy-toc-num">{item.num}</span>
                  <span className="privacy-toc-title">{item.label}</span>
                  <ArrowDownRight size={14} className="privacy-toc-arrow" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {/* Legal Sections (exact existing wording preserved verbatim) */}
        <div className="privacy-body">
          {POLICY_SECTIONS.map((section) => (
            <article key={section.id} id={section.id} className="privacy-section-block">
              <h2>{section.title}</h2>
              <div className="privacy-prose">
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </article>
          ))}

          {/* Section 11 — Data Rights & Consent Withdrawal Form */}
          <article id="rights-request" className="privacy-section-block privacy-rights-block">
            <h2>11. Data Rights &amp; Consent Withdrawal Form</h2>
            <div className="privacy-prose">
              <p>
                Use this form to withdraw consent, request access or correction, request deletion of
                submitted enquiry data, or raise a privacy concern with our Dahod office.
              </p>
            </div>
            <PrivacyRightsForm />
          </article>
        </div>
      </div>
    </section>
  );
}
