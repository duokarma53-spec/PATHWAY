"use client";

import React, { useEffect, useRef } from "react";
import { EditorialKicker } from "@/components/ui/EditorialPrimitives";

const STAGES = [
  {
    num: "01",
    title: "Counselling",
    text: "Discuss your academic background, career goals, destination preferences and overall budget.",
  },
  {
    num: "02",
    title: "Shortlisting",
    text: "Compare suitable courses and universities aligned with your profile and entry requirements.",
  },
  {
    num: "03",
    title: "Applications",
    text: "Prepare statements, references and forms cleanly ahead of institutional timelines.",
  },
  {
    num: "04",
    title: "Visa",
    text: "Organize checklists, financial paperwork and pre-departure arrangements for your transition.",
  },
] as const;

interface JourneySectionProps {
  bandClass?: string;
}

export function JourneySection({ bandClass = "" }: JourneySectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const list = listRef.current;
    if (!section || !list) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = Array.from(list.querySelectorAll<HTMLLIElement>(".journey-item"));

    if (reducedMotion) {
      list.style.setProperty("--fill", "1");
      items.forEach((li, i) => {
        li.classList.add("is-reached");
        li.classList.toggle("is-active", i === 0);
      });
      return;
    }

    let inView = false;
    let rafPending = false;

    const update = () => {
      rafPending = false;
      const vh = window.innerHeight || 900;
      const triggerY = vh * 0.68;

      const listRect = list.getBoundingClientRect();
      const firstNode = items[0]?.querySelector<HTMLElement>(".journey-node");
      const lastNode = items[items.length - 1]?.querySelector<HTMLElement>(".journey-node");

      if (firstNode && lastNode) {
        const firstCenter = firstNode.getBoundingClientRect().top + firstNode.offsetHeight / 2;
        const lastCenter = lastNode.getBoundingClientRect().top + lastNode.offsetHeight / 2;
        const span = Math.max(1, lastCenter - firstCenter);
        const progress = Math.min(1, Math.max(0, (triggerY - firstCenter) / span));
        list.style.setProperty("--fill", progress.toFixed(4));
      } else {
        const fill = Math.min(1, Math.max(0, (triggerY - listRect.top) / (listRect.height || 1)));
        list.style.setProperty("--fill", fill.toFixed(4));
      }

      let activeIdx = -1;
      items.forEach((li, idx) => {
        const top = li.getBoundingClientRect().top;
        const reached = top <= triggerY + 36;
        li.classList.toggle("is-reached", reached);
        if (top <= triggerY) {
          activeIdx = idx;
        }
      });

      // Keep stage 01 lightly highlighted when section first enters view
      if (activeIdx === -1 && listRect.top < vh * 0.85) {
        activeIdx = 0;
        items[0]?.classList.add("is-reached");
      }

      items.forEach((li, idx) => {
        li.classList.toggle("is-active", idx === activeIdx);
      });
    };

    const scheduleUpdate = () => {
      if (inView && !rafPending) {
        rafPending = true;
        requestAnimationFrame(update);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
        if (inView) update();
      },
      { rootMargin: "160px 0px" }
    );

    io.observe(section);
    update();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <section
      id="process"
      ref={sectionRef}
      className={`journey-editorial ${bandClass}`.trim()}
      aria-label="Student admission journey"
    >
      <div className="journey-shell">
        <div className="journey-head" data-reveal="">
          <EditorialKicker>How We Work</EditorialKicker>
          <h2 className="journey-heading">
            Four clear <em>steps forward</em>
          </h2>
          <p className="journey-lead">
            A structured four-step process, from your first conversation to pre-departure readiness.
          </p>
        </div>

        <ol className="journey-timeline" ref={listRef}>
          <div className="journey-spine-track" aria-hidden="true">
            <div className="journey-spine-fill" />
          </div>

          {STAGES.map((stage, idx) => {
            const side = idx % 2 === 0 ? "is-left" : "is-right";
            return (
              <li
                key={stage.num}
                className={`journey-item ${side}`}
                data-reveal=""
                data-reveal-delay={`${idx * 55}ms`}
              >
                <span className="journey-node" aria-hidden="true">
                  <span>{stage.num}</span>
                </span>

                <div className="journey-panel">
                  <div className="journey-connector" aria-hidden="true" />
                  <span className="journey-stage-tag">Stage {stage.num}</span>
                  <h3 className="journey-stage-title">{stage.title}</h3>
                  <p className="journey-stage-desc">{stage.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
