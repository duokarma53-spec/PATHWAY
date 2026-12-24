import type { Metadata } from "next";
import React from "react";
import { PageBanner } from "@/components/sections/PageBanner";
import { JourneySection } from "@/components/sections/JourneySection";
import { CtaBand } from "@/components/sections/CtaBand";

export const metadata: Metadata = {
  title: "Why Pathway | Pathway",
  description: "Personalized, transparent, student-first counselling.",
};

const EXPECTATIONS = [
  {
    title: "Personalized guidance",
    text: "Every student's journey is different. We don't believe in one-size-fits-all answers.",
  },
  {
    title: "University expertise",
    text: "We look at admission criteria, course structures and long-term career prospects.",
  },
  {
    title: "End-to-end support",
    text: "Counselling, application, documentation, visa processing and travel preparation.",
  },
  {
    title: "Student first",
    text: "A Dahod centre that puts accessible, transparent and factual guidance first.",
  },
];

export default function WhyPathwayPage() {
  return (
    <>
      <PageBanner
        line1="We help build your"
        line2="next chapter."
        note="We do more than process applications. We stay with you from first talk to flight."
        styleVars={{ "--x": "50%", "--w": "118%" } as React.CSSProperties}
      />

      <section>
        <h2>What you can expect</h2>
        <div className="tiles">
          {EXPECTATIONS.map((item) => (
            <div key={item.title} className="lit">
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <JourneySection />

      <CtaBand />
    </>
  );
}
