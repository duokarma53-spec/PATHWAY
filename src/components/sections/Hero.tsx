"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";

export function Hero() {
  const heroRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const lawnRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    const scene = sceneRef.current;
    const title = titleRef.current;
    const sky = skyRef.current;
    const lawn = lawnRef.current;
    if (!hero || !scene || !title || !sky || !lawn) {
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

      if (still) {
        scene.style.transform = `translate3d(${x0}px,${y0}px,0) scale(${s})`;
        lawn.style.transform = "scale(1.04)";
        sky.style.transform = "scale(1)";
        title.style.transform = "none";
      }
    };

    const frame = () => {
      if (!active || !scene || !lawn || !sky || !title) return;
      tx += (mx - tx) * 0.055;
      ty += (my - ty) * 0.055;

      scene.style.transform = `translate3d(${x0 - tx * 10}px,${y0 - ty * 5}px,0) scale(${s})`;
      lawn.style.transform = `translateX(${(-tx * 9) / s}px) scale(1.05)`;
      sky.style.transform = `translate3d(${tx * 14}px,${ty * 8}px,0) scale(1.02)`;
      title.style.transform = `translate3d(${tx * 6}px,${ty * 3}px,0)`;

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
    if (!still) {
      frame();
    }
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
    <section className="hero" ref={heroRef} aria-label="Introduction">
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
      <div className="foot">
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
    </section>
  );
}
