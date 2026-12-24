"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";

export function Hero() {
  const trackRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const lawnRef = useRef<HTMLImageElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const hero = heroRef.current;
    const scene = sceneRef.current;
    const title = titleRef.current;
    const sky = skyRef.current;
    const lawn = lawnRef.current;
    const foot = footRef.current;
    const veil = veilRef.current;
    if (!track || !hero || !scene || !title || !sky || !lawn || !foot || !veil) {
      return;
    }

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0;
    let H = 0;
    let s = 1;
    let x0 = 0;
    let y0 = 0;
    let mx = 0;
    let my = 0;
    let tx = 0;
    let ty = 0;
    let rafId = 0;
    let active = true;

    const layout = () => {
      if (!hero || !title) return;
      W = hero.clientWidth;
      H = hero.clientHeight;
      const phone = W < 760;
      const size = phone ? Math.min(W * 0.102, 60) : Math.min(W * 0.073, H * 0.132, 150);
      title.style.fontSize = `${size}px`;
      const top = phone ? 112 : Math.max(100, H * 0.125);
      title.style.top = `${top}px`;
      const tips = top + size * 2.04 - size * (phone ? 0.12 : 0.48);
      s = Math.max((W / 1280) * 1.02, (H - tips) / 600);
      x0 = (W - 1280 * s) / 2;
      y0 = tips - 12 * s;
      if (y0 + 568 * s < H) y0 = H - 568 * s;
    };

    const frame = () => {
      if (!active || !track || !scene || !lawn || !sky || !title || !foot || !veil) return;
      tx += (mx - tx) * 0.055;
      ty += (my - ty) * 0.055;
      const r = track.getBoundingClientRect();
      const p = still ? 0 : Math.min(1, Math.max(0, -r.top / (r.height - H || 1)));
      const e = p * p * (3 - 2 * p);
      const z = 1 + e * 1.15;
      const dx = (x0 + 640 * s) * (1 - z) + x0 * z;
      const dy = (y0 + 300 * s) * (1 - z) + y0 * z + e * (H * 0.5 - (y0 + 300 * s));

      scene.style.transform = `translate3d(${dx - tx * 10}px,${dy - ty * 5}px,0) scale(${s * z})`;
      lawn.style.transform = `translateX(${(-tx * 9) / s}px) scale(${1.05 + e * 0.12})`;
      sky.style.transform = `translate3d(${tx * 14}px,${ty * 8 + e * 30}px,0) scale(${1 + e * 0.08})`;
      title.style.transform = `translate3d(${tx * 6}px,${ty * 3 + e * H * 0.16}px,0)`;
      title.style.opacity = String(1 - Math.max(0, (p - 0.2) / 0.35));
      foot.style.opacity = String(1 - Math.min(1, p / 0.28));
      foot.style.visibility = p > 0.3 ? "hidden" : "visible";
      veil.style.opacity = String(Math.max(0, (p - 0.6) / 0.4));

      rafId = requestAnimationFrame(frame);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && !still) {
        mx = (e.clientX / window.innerWidth) * 2 - 1;
        my = (e.clientY / window.innerHeight) * 2 - 1;
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("resize", layout);
    layout();
    frame();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (active) layout();
      });
    }

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", layout);
    };
  }, []);

  return (
    <div className="track" ref={trackRef}>
      <section className="hero" ref={heroRef}>
        <div className="layer sky" ref={skyRef} />
        <div className="wash" />
        <h1 ref={titleRef}>
          <span>Your world begins</span>
          <span>beyond borders.</span>
        </h1>
        <div className="scene" ref={sceneRef}>
          <img className="lawn" ref={lawnRef} src="/images/hero-lawn.webp" alt="" />
          <img
            className="stone"
            src="/images/hero-stone.webp"
            alt="A stone college building with Gothic spires"
          />
        </div>
        <div className="scrim" />
        <div className="foot glass lit" ref={footRef}>
          <p>
            Personalized guidance for ambitious students, from choosing a course to securing your
            admission in India or abroad.
          </p>
          <div className="actions">
            <a className="btn main" href="#enquiry">
              Start your journey
            </a>
            <Link className="btn" href="/study-abroad">
              Explore destinations
            </Link>
          </div>
        </div>
        <div className="veil" ref={veilRef} />
      </section>
    </div>
  );
}
