"use client";

import React, { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { HOME_DESTINATIONS } from "@/lib/destinations-data";
import { EditorialActionLink, EditorialKicker } from "@/components/ui/EditorialPrimitives";

export function DestinationsSection() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    const imgs = Array.from(section.querySelectorAll<HTMLImageElement>(".dest-parallax-img"));
    if (imgs.length === 0) return;

    let inView = false;
    let ticking = false;

    const updateParallax = () => {
      ticking = false;
      if (!inView) return;
      const vh = window.innerHeight || 900;
      const phone = window.innerWidth < 760;
      const maxShift = phone ? 8 : 16;

      imgs.forEach((img) => {
        const frame = img.closest<HTMLElement>(".dest-panel");
        if (!frame) return;
        const rect = frame.getBoundingClientRect();
        const centerRatio = (rect.top + rect.height / 2 - vh / 2) / vh;
        const clamped = Math.max(-1, Math.min(1, centerRatio));
        img.style.setProperty("--dest-py", `${(clamped * -maxShift).toFixed(2)}px`);
      });
    };

    const onScroll = () => {
      if (inView && !ticking) {
        ticking = true;
        requestAnimationFrame(updateParallax);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
        if (inView) updateParallax();
      },
      { rootMargin: "120px 0px" }
    );

    io.observe(section);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const featuredDest = HOME_DESTINATIONS[0];
  const secondaryDests = HOME_DESTINATIONS.slice(1);

  return (
    <section
      id="destinations"
      ref={sectionRef}
      className="destinations-showcase"
      aria-label="Study abroad destinations"
    >
      <div className="destinations-shell">
        {/* Header */}
        <div className="destinations-head" data-reveal="">
          <div>
            <EditorialKicker tone="dark">Study Abroad</EditorialKicker>
            <h2 className="destinations-heading">
              Where will your <em>next chapter</em> take you?
            </h2>
          </div>
          <p className="destinations-lead">
            Explore key destination countries alongside course focus areas and upcoming intake
            planning windows.
          </p>
        </div>

        {/* Asymmetric Editorial Composition */}
        <div className="dest-showcase-grid">
          {/* 01 — Featured Wide Architectural Panel */}
          <article className="dest-panel is-featured" data-reveal="">
            <div className="dest-media" aria-hidden="true">
              <img
                className="dest-parallax-img"
                src={featuredDest.image}
                alt={featuredDest.imageAlt}
                loading="lazy"
                decoding="async"
              />
              <div className="dest-scrim is-featured-scrim" />
            </div>

            <div className="dest-panel-content is-featured-content">
              <div className="dest-top-bar">
                <span className="dest-index">{featuredDest.num} / Featured Destination</span>
              </div>

              <div className="dest-featured-bottom">
                <div className="dest-featured-main">
                  <h3 className="dest-country-title is-featured-title">{featuredDest.name}</h3>
                  <p className="dest-country-desc">{featuredDest.text}</p>
                  <a className="dest-link" href="#enquiry">
                    <span>Discuss {featuredDest.name} options</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </div>

                <dl className="dest-meta-ledger">
                  <div>
                    <dt>Popular courses</dt>
                    <dd>{featuredDest.coursesPlaceholder}</dd>
                  </div>
                  <div>
                    <dt>Intakes</dt>
                    <dd>{featuredDest.intakesPlaceholder}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </article>

          {/* 02–04 — Secondary Destination Panels */}
          <div className="dest-secondary-row">
            {secondaryDests.map((dest, idx) => (
              <article
                key={dest.name}
                className="dest-panel is-secondary"
                data-reveal=""
                data-reveal-delay={`${(idx + 1) * 60}ms`}
              >
                <div className="dest-media" aria-hidden="true">
                  <img
                    className="dest-parallax-img"
                    src={dest.image}
                    alt={dest.imageAlt}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="dest-scrim" />
                </div>

                <div className="dest-panel-content">
                  <div className="dest-top-bar">
                    <span className="dest-index">{dest.num}</span>
                  </div>

                  <div className="dest-bottom-stack">
                    <h3 className="dest-country-title">{dest.name}</h3>
                    <p className="dest-country-desc">{dest.text}</p>

                    <dl className="dest-meta-ledger is-compact">
                      <div>
                        <dt>Popular courses</dt>
                        <dd>{dest.coursesPlaceholder}</dd>
                      </div>
                      <div>
                        <dt>Intakes</dt>
                        <dd>{dest.intakesPlaceholder}</dd>
                      </div>
                    </dl>

                    <a className="dest-link" href="#enquiry">
                      <span>Discuss {dest.name} options</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Bottom Archive Link */}
        <div className="destinations-footer" data-reveal="">
          <EditorialActionLink href="/study-abroad" variant="boxed" tone="dark">
            Study abroad
          </EditorialActionLink>
        </div>
      </div>
    </section>
  );
}
