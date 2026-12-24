import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hero } from "@/components/sections/Hero";
import { UpdatesTicker } from "@/components/sections/UpdatesTicker";
import { EducationUpdatesSection } from "@/components/sections/EducationUpdatesSection";
import { JourneySection } from "@/components/sections/JourneySection";
import { StudentStoriesSection } from "@/components/sections/StudentStoriesSection";
import { CtaBand } from "@/components/sections/CtaBand";
import { EnquirySection } from "@/components/sections/EnquirySection";
import { ScrollRevealObserver } from "@/components/sections/ScrollRevealObserver";

const OVERVIEW_SERVICES = [
  "University selection",
  "Application guidance",
  "Overseas education",
  "Visa assistance",
  "Pre-departure support",
];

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
    image: "/images/dest-uk.jpg",
    imageAlt: "Historic stone university quadrangle in the United Kingdom",
    text: "Degrees across England, Scotland, Wales and Northern Ireland. Check current post-study work rules against official guidance before applying.",
    coursesPlaceholder: "[Placeholder: Add popular UK courses — e.g., Business, Engineering, Healthcare, Computing]",
    intakesPlaceholder: "[Placeholder: Add verified UK intake months & deadlines]",
  },
  {
    name: "Canada",
    image: "/images/dest-canada.jpg",
    imageAlt: "Canadian university campus courtyard with stone buildings and autumn trees",
    text: "Universities and colleges across Canadian provinces, where early shortlisting helps plan around study-permit documentation.",
    coursesPlaceholder: "[Placeholder: Add popular Canada courses & diploma pathways]",
    intakesPlaceholder: "[Placeholder: Add verified Canada intake months & deadlines]",
  },
  {
    name: "United States",
    image: "/images/dest-usa.jpg",
    imageAlt: "American university campus walkway and brick academic buildings",
    text: "Wide selection of undergraduate and postgraduate degrees with flexible major structures and research pathways.",
    coursesPlaceholder: "[Placeholder: Add popular US majors & STEM / business programs]",
    intakesPlaceholder: "[Placeholder: Add verified US intake months & deadlines]",
  },
  {
    name: "Australia",
    image: "/images/dest-australia.jpg",
    imageAlt: "Australian university campus grounds under clear daylight",
    text: "Recognized universities across major Australian cities with structured entry criteria and clear documentation timelines.",
    coursesPlaceholder: "[Placeholder: Add popular Australia courses & allied health fields]",
    intakesPlaceholder: "[Placeholder: Add verified Australia intake months & deadlines]",
  },
];

export default function Home() {
  return (
    <>
      <ScrollRevealObserver />
      <Hero />

      <div className="home-sheet">
        {/* Opening cover strip — slides up cleanly over the sticky hero */}
        <section className="band-white cover-top" aria-label="Consultancy overview">
          <div className="center cover-lead" data-reveal="">
            <h2 style={{ maxWidth: "18em" }}>
              One counsellor, one plan, from your first question to your first day on campus.
            </h2>
            <Link className="more" href="/why-pathway">
              Why Pathway
            </Link>
          </div>

          <div className="overview-strip" data-reveal="">
            <div className="overview-block">
              <span className="overview-label">Core Services</span>
              <div className="overview-links">
                {OVERVIEW_SERVICES.map((svc) => (
                  <a key={svc} href="#services" className="overview-item">
                    <span>{svc}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>

            <div className="overview-block">
              <span className="overview-label">Study Destinations</span>
              <div className="overview-links">
                {DESTINATIONS.map((dest) => (
                  <a key={dest.name} href="#destinations" className="overview-item">
                    <span>{dest.name}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                ))}
                <Link href="/study-abroad" className="overview-item is-accent">
                  <span>Compare destinations</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <UpdatesTicker />

        <EducationUpdatesSection />

        <section id="services" className="band-white">
          <div className="split">
            <div className="sticky-col" data-reveal="">
              <span className="updates-kicker">What We Offer</span>
              <h2>Guidance tailored to your ambition</h2>
              <p className="lead">
                Honest, step-by-step advising for students applying in India or planning to study
                abroad.
              </p>
            </div>
            <div className="list">
              {SERVICES.map((svc) => (
                <details
                  key={svc.title}
                  name="a"
                  open={svc.open}
                  className="pw-details lit"
                  data-reveal=""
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

        <section id="destinations" className="band-mist">
          <div className="split" data-reveal="">
            <div>
              <span className="updates-kicker">Study Abroad</span>
              <h2>Where will your next chapter take you?</h2>
            </div>
            <p className="lead">
              Explore key destination countries alongside course focus areas and upcoming intake
              planning windows.
            </p>
          </div>

          <div className="dest-grid">
            {DESTINATIONS.map((dest) => (
              <article key={dest.name} className="dest-card lit" data-reveal="">
                <div className="dest-img-wrap">
                  <img src={dest.image} alt={dest.imageAlt} />
                </div>
                <div className="dest-body">
                  <h3>{dest.name}</h3>
                  <p className="dest-desc">{dest.text}</p>

                  <dl className="dest-facts">
                    <div>
                      <dt>Popular courses</dt>
                      <dd>{dest.coursesPlaceholder}</dd>
                    </div>
                    <div>
                      <dt>Intakes</dt>
                      <dd>{dest.intakesPlaceholder}</dd>
                    </div>
                  </dl>

                  <a className="dest-cta" href="#enquiry">
                    <span>Discuss {dest.name} options</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>

          <Link className="more" href="/study-abroad">
            Study abroad
          </Link>
        </section>

        <JourneySection bandClass="band-white" />

        <StudentStoriesSection />

        <CtaBand bandClass="band-white" />

        <EnquirySection />
      </div>
    </>
  );
}
