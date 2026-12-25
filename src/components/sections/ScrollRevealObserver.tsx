"use client";

import { useEffect } from "react";

export function ScrollRevealObserver() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (els.length === 0) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const viewportH = window.innerHeight || 900;
    els.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= viewportH * 0.95) {
        el.classList.add("is-visible");
      } else {
        if (el.dataset.revealDelay) {
          el.style.transitionDelay = el.dataset.revealDelay;
        }
        el.classList.add("reveal-ready");
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      {
        rootMargin: "160px 0px 80px 0px",
        threshold: 0.01,
      }
    );

    els.forEach((el) => {
      if (!el.classList.contains("is-visible")) {
        observer.observe(el);
      }
    });

    // Safety fallback so no element ever stays hidden if observer misses
    const fallbackTimer = window.setTimeout(() => {
      els.forEach((el) => el.classList.add("is-visible"));
    }, 2500);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  return null;
}
