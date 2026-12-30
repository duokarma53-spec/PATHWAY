import type { Metadata } from "next";
import React from "react";
import { PageBanner } from "@/components/sections/PageBanner";
import { MbbsAbroadSection } from "@/components/sections/MbbsAbroadSection";
import { CtaBand } from "@/components/sections/CtaBand";

export const metadata: Metadata = {
  title: "Study abroad | Pathway",
  description: "Study in the UK, Canada, the US or Australia.",
};

const DESTINATIONS = [
  {
    name: "United Kingdom",
    text: "Degrees in England, Scotland, Wales and Northern Ireland. Post-study visa rules change on 1 January 2027.",
  },
  {
    name: "Canada",
    text: "Universities and colleges with a yearly limit on many study permits, so early planning matters.",
  },
  {
    name: "United States",
    text: "A very wide choice of universities and majors, with flexible course structures.",
  },
  {
    name: "Australia",
    text: "Universities in all major cities, with intakes that usually begin early and mid year.",
  },
];

const CONSIDERATIONS = [
  {
    title: "Course and career fit",
    text: "Start with what you want to study and the work you want afterwards, then pick the country.",
    open: true,
  },
  {
    title: "Total cost",
    text: "Count tuition, living costs, insurance, visa fees and travel for the whole course.",
  },
  {
    title: "Language and entry requirements",
    text: "Each university sets its own marks and English test scores. We check these for your shortlist.",
  },
  {
    title: "Work rules after study",
    text: "These change often. We confirm them against official sources when you apply.",
  },
];

export default function StudyAbroadPage() {
  return (
    <>
      <PageBanner
        line1="Where will your next"
        line2="chapter take you?"
        note="Compare destinations with someone who starts from your goals and budget."
        styleVars={{ "--x": "50%", "--w": "108%" } as React.CSSProperties}
      />

      <section className="aura">
        <h2>Destinations</h2>
        <div className="tiles">
          {DESTINATIONS.map((dest) => (
            <a key={dest.name} className="lit" href="/#enquiry">
              <h3>{dest.name}</h3>
              <p>{dest.text}</p>
            </a>
          ))}
        </div>
      </section>

      <MbbsAbroadSection />

      <section>
        <div className="split">
          <h2 className="sticky-col">Before you choose a country</h2>
          <div className="list">
            {CONSIDERATIONS.map((item) => (
              <details
                key={item.title}
                name="b"
                open={item.open}
                className="pw-details lit"
              >
                <summary>{item.title}</summary>
                <div>
                  <p>{item.text}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <CtaBand heading="Not sure which country suits you?" />
    </>
  );
}
