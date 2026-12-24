"use client";

import React, { useEffect, useRef } from "react";

const STAGES = [
  {
    num: 1,
    title: "Counselling",
    text: "Discuss your academic background, career goals, destination preferences and overall budget.",
  },
  {
    num: 2,
    title: "Shortlisting",
    text: "Compare suitable courses and universities aligned with your profile and entry requirements.",
  },
  {
    num: 3,
    title: "Applications",
    text: "Prepare statements, references and forms cleanly ahead of institutional timelines.",
  },
  {
    num: 4,
    title: "Visa",
    text: "Organize checklists, financial paperwork and pre-departure arrangements for your transition.",
  },
];

interface JourneySectionProps {
  bandClass?: string;
}

export function JourneySection({ bandClass = "band-white" }: JourneySectionProps) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const journey = listRef.current;
    if (!journey) return;

    const update = () => {
      const r = journey.getBoundingClientRect();
      const line = window.innerHeight * 0.72;
      const fill = Math.min(1, Math.max(0, (line - r.top) / (r.height || 1)));
      journey.style.setProperty("--fill", String(fill));
      journey.querySelectorAll("li").forEach((li) => {
        li.classList.toggle("on", li.getBoundingClientRect().top < line);
      });
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <section id="process" className={bandClass}>
      <div className="center" data-reveal="">
        <span className="updates-kicker">How We Work</span>
        <h2>Four clear steps forward</h2>
        <p className="lead">
          A structured four-step process, from your first conversation to pre-departure readiness.
        </p>
      </div>
      <ol className="journey" ref={listRef}>
        {STAGES.map((stage) => (
          <li key={stage.num} data-reveal="">
            <i>{stage.num}</i>
            <div className="lit">
              <h3>{stage.title}</h3>
              <p>{stage.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
