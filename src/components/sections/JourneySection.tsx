"use client";

import React, { useEffect, useRef } from "react";

const STAGES = [
  { num: 1, title: "Discover", text: "Discuss your background, interests and goals." },
  { num: 2, title: "Shortlist", text: "Identify suitable courses and pathways." },
  { num: 3, title: "Apply", text: "Receive guidance through the admission process." },
  { num: 4, title: "Secure", text: "Ensure documentation is correctly prepared." },
  { num: 5, title: "Prepare", text: "Get support with visa and final arrangements." },
  { num: 6, title: "Fly", text: "Begin the next chapter of your journey." },
];

export function JourneySection() {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const journey = listRef.current;
    if (!journey) return;

    const update = () => {
      const r = journey.getBoundingClientRect();
      const line = window.innerHeight * 0.65;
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
    <section className="aura">
      <div className="center">
        <h2>How we move forward</h2>
        <p className="lead">Six stages, from the first conversation to your flight.</p>
      </div>
      <ol className="journey" ref={listRef}>
        {STAGES.map((stage) => (
          <li key={stage.num}>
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
