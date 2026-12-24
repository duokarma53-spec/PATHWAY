import React from "react";
import Link from "next/link";
import { Hero } from "@/components/sections/Hero";
import { UpdatesTicker } from "@/components/sections/UpdatesTicker";
import { EducationUpdatesSection } from "@/components/sections/EducationUpdatesSection";
import { JourneySection } from "@/components/sections/JourneySection";
import { CtaBand } from "@/components/sections/CtaBand";
import { EnquirySection } from "@/components/sections/EnquirySection";

const SERVICES = [
  {
    title: "University selection",
    text: "We match courses and universities to your marks, interests, budget and career goal, and give you a shortlist with the reasons for each.",
    open: true,
  },
  {
    title: "Application guidance",
    text: "Help with forms, documents and deadlines, so each application is complete before it goes in.",
  },
  {
    title: "Overseas education",
    text: "Planning your degree abroad: destination, intake, entry requirements and costs, explained plainly.",
  },
  {
    title: "Visa assistance",
    text: "Document checklists and preparation for your student visa. The decision always rests with the immigration authority.",
  },
  {
    title: "Pre-departure support",
    text: "Travel preparation, final paperwork and what to arrange before you fly.",
  },
];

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

export default function Home() {
  return (
    <>
      <Hero />

      <section className="dark center">
        <h2 style={{ maxWidth: "18em" }}>
          One counsellor, one plan, from your first question to your first day on campus.
        </h2>
        <Link className="more" href="/why-pathway">
          Why Pathway
        </Link>
      </section>

      <UpdatesTicker />

      <EducationUpdatesSection />

      <section id="services" className="aura">
        <div className="split">
          <div className="sticky-col">
            <h2>Guidance tailored to your ambition</h2>
          </div>
          <div className="list">
            {SERVICES.map((svc) => (
              <details
                key={svc.title}
                name="a"
                open={svc.open}
                className="pw-details lit"
              >
                <summary>{svc.title}</summary>
                <div>
                  <p>{svc.text}</p>
                </div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="aura">
        <h2>Where will your next chapter take you?</h2>
        <div className="tiles">
          {DESTINATIONS.map((dest) => (
            <a key={dest.name} className="lit" href="#enquiry">
              <h3>{dest.name}</h3>
              <p>{dest.text}</p>
            </a>
          ))}
        </div>
        <Link className="more" href="/study-abroad">
          Study abroad
        </Link>
      </section>

      <JourneySection />

      <CtaBand />

      <EnquirySection />
    </>
  );
}
