"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

const SERVICES = [
  {
    num: "01",
    title: "University selection",
    text: "We match courses and universities to your marks, interests, budget and career goal, and give you a shortlist with the reasons for each.",
  },
  {
    num: "02",
    title: "Application guidance",
    text: "Help with forms, documents and deadlines, so each application is complete before it goes in.",
  },
  {
    num: "03",
    title: "Overseas education",
    text: "Planning your degree abroad: destination, intake, entry requirements and costs, explained plainly.",
  },
  {
    num: "04",
    title: "Visa assistance",
    text: "Document checklists and preparation for your student visa. The decision always rests with the immigration authority.",
  },
  {
    num: "05",
    title: "Pre-departure support",
    text: "Travel preparation, final paperwork and what to arrange before you fly.",
  },
] as const;

export function ServicesSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();
  const activeService = openIndex !== null ? SERVICES[openIndex] : null;

  return (
    <section id="services" className="services-editorial" aria-label="Consulting services">
      <div className="services-shell">
        <div className="services-split">
          {/* Left Sticky Editorial Column */}
          <div className="services-aside sticky-col" data-reveal="">
            <span className="updates-kicker">What We Offer</span>
            <h2 className="services-heading">
              Guidance tailored to <em>your ambition</em>
            </h2>
            <p className="services-lead">
              Honest, step-by-step advising for students applying in India or planning to study
              abroad.
            </p>

            <div className="services-aside-detail">
              <div className="services-counter">
                <span className="services-counter-index">
                  {activeService ? activeService.num : "—"} / 05
                </span>
                <span className="services-counter-label">
                  {activeService ? activeService.title : "Select a service to view details"}
                </span>
              </div>

              <Link href="/#enquiry" className="editorial-action">
                <span>Talk to a counsellor</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Right Interactive Consulting Rows */}
          <div className="services-ledger" role="list">
            {SERVICES.map((svc, idx) => {
              const isOpen = openIndex === idx;
              const triggerId = `${baseId}-trigger-${idx}`;
              const panelId = `${baseId}-panel-${idx}`;

              return (
                <div
                  key={svc.title}
                  role="listitem"
                  className={`service-row ${isOpen ? "is-open" : ""}`}
                  data-reveal=""
                  data-reveal-delay={`${idx * 55}ms`}
                >
                  <button
                    id={triggerId}
                    type="button"
                    className="service-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex((prev) => (prev === idx ? null : idx))}
                  >
                    <span className="service-num">{svc.num}</span>
                    <span className="service-title">{svc.title}</span>
                    <span className="service-indicator" aria-hidden="true">
                      <span className="service-bar h" />
                      <span className="service-bar v" />
                    </span>
                  </button>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    className="service-panel"
                  >
                    <div className="service-panel-inner">
                      <p className="service-desc">{svc.text}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
