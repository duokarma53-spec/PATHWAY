import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EditorialActionLink, EditorialKicker } from "@/components/ui/EditorialPrimitives";
import { Hero } from "@/components/sections/Hero";
import { UpdatesTicker } from "@/components/sections/UpdatesTicker";
import { EducationUpdatesSection } from "@/components/sections/EducationUpdatesSection";
import { ServicesSection } from "@/components/sections/ServicesSection";
import { DestinationsSection } from "@/components/sections/DestinationsSection";
import { HOME_DESTINATIONS } from "@/lib/destinations-data";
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

export default function Home() {
  return (
    <>
      <ScrollRevealObserver />
      <div className="hero-cinema">
        <Hero />
        <div className="hero-pullback-space" aria-hidden="true" />

        <div className="home-sheet">
        {/* SECTION 1: Luxury Editorial Introduction — leads smoothly into Latest Education Updates */}
          <section className="intro-editorial cover-top" aria-label="Consultancy overview">
            <div className="intro-shell">
              <div className="intro-manifesto" data-reveal="">
                <EditorialKicker>Pathway Education Consultancy</EditorialKicker>
                <h2 className="intro-headline">
                  One counsellor, one plan, from your first question to{" "}
                  <em>your first day on campus.</em>
                </h2>
                <div className="intro-manifesto-foot">
                  <EditorialActionLink href="/why-pathway" variant="boxed" tone="light">
                    Why Pathway
                  </EditorialActionLink>
                </div>
              </div>

              <div className="intro-index" data-reveal="">
                <div className="intro-index-col">
                  <span className="editorial-index-label">Core Services</span>
                  <ul className="editorial-index-list">
                    {OVERVIEW_SERVICES.map((svc, idx) => (
                      <li key={svc}>
                        <a href="#services" className="editorial-index-link">
                          <span className="editorial-index-num">0{idx + 1}</span>
                          <span className="editorial-index-name">{svc}</span>
                          <ArrowRight size={14} className="editorial-index-arrow" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="intro-index-col">
                  <span className="editorial-index-label">Study Destinations</span>
                  <ul className="editorial-index-list">
                    {HOME_DESTINATIONS.map((dest) => (
                      <li key={dest.name}>
                        <a href="#destinations" className="editorial-index-link">
                          <span className="editorial-index-name">{dest.name}</span>
                          <ArrowRight size={14} className="editorial-index-arrow" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                    <li>
                      <Link href="/study-abroad" className="editorial-index-link is-accent">
                        <span className="editorial-index-name">Compare destinations</span>
                        <ArrowRight size={14} className="editorial-index-arrow" aria-hidden="true" />
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          <UpdatesTicker />

          <EducationUpdatesSection />

          <ServicesSection />

          <DestinationsSection />

          <JourneySection />

          <StudentStoriesSection />

        <CtaBand bandClass="band-white" />

        <EnquirySection />
        </div>
      </div>
    </>
  );
}
