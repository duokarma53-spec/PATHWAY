"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

export function Hero() {
  const heroRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const stoneRef = useRef<HTMLImageElement>(null);
  const lawnRef = useRef<HTMLImageElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const atmoRef = useRef<HTMLDivElement>(null);
  const tintRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const footRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    const scene = sceneRef.current;
    const stone = stoneRef.current;
    const lawn = lawnRef.current;
    const sky = skyRef.current;
    const atmo = atmoRef.current;
    const tint = tintRef.current;
    const title = titleRef.current;
    const foot = footRef.current;
    if (!hero || !scene || !stone || !lawn || !sky || !atmo || !tint || !title || !foot) {
      return;
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0;
    let H = 0;
    let phone = false;
    let s = 1;
    let x0 = 0;
    let y0 = 0;
    let travelDist = 1;

    // Smoothed camera & pointer state (scrubbed lerp)
    let mx = 0;
    let my = 0;
    let tx = 0;
    let ty = 0;
    let targetP = 0;
    let curP = 0;
    let rafId = 0;
    let active = true;

    const cinema = hero.closest<HTMLElement>(".hero-cinema");
    const pullSpace = cinema?.querySelector<HTMLElement>(".hero-pullback-space");

    const computeScrollTarget = () => {
      if (reducedMotion || !cinema) {
        targetP = 0;
        return;
      }
      const rect = cinema.getBoundingClientRect();
      targetP = clamp01(-rect.top / (travelDist || 1));
    };

    const layout = () => {
      W = hero.clientWidth;
      H = hero.clientHeight;
      phone = W < 760;

      const size = phone
        ? Math.min(W * 0.102, H * 0.068, 52)
        : Math.min(W * 0.072, H * 0.13, 144);
      title.style.fontSize = `${size}px`;
      const top = phone ? Math.max(86, H * 0.12) : Math.max(100, H * 0.12);
      title.style.top = `${top}px`;

      const tips = top + size * 2.04 - size * (phone ? 0.14 : 0.48);
      s = Math.max((W / 1280) * 1.02, (H - tips) / 600);
      x0 = (W - 1280 * s) / 2;
      y0 = tips - 12 * s;
      if (y0 + 568 * s < H) y0 = H - 568 * s;

      const pullH = pullSpace ? pullSpace.offsetHeight : 0;
      travelDist = Math.max(H, pullH + H);
      computeScrollTarget();

      if (reducedMotion) {
        curP = 0;
        scene.style.transform = `translate3d(${x0}px,${y0}px,0) scale(${s})`;
        stone.style.transform = "scale(1)";
        lawn.style.transform = "scale(1.02)";
        sky.style.transform = "scale(1)";
        atmo.style.transform = "scale(1)";
        atmo.style.opacity = "1";
        tint.style.opacity = "0";
        title.style.transform = "none";
        title.style.opacity = "1";
        foot.style.transform = "none";
        foot.style.opacity = "1";
      }
    };

    const applyTransforms = (p: number) => {
      const e = easeOutCubic(p);

      if (phone) {
        // Lightweight GPU mobile transition (no desktop mouse lerp or heavy multi-zoom)
        const mobScale = 1.06 - 0.06 * e;
        const dx = (x0 + 640 * s) * (1 - mobScale) + x0 * mobScale;
        const dy = (y0 + 220 * s) * (1 - mobScale) + y0 * mobScale - 14 * e;
        scene.style.transform = `translate3d(${dx}px,${dy}px,0) scale(${s * mobScale})`;
        stone.style.transform = "none";
        lawn.style.transform = `translate3d(0,${-10 * e}px,0) scale(${1.04 - 0.04 * e})`;
        sky.style.transform = `translate3d(0,${-12 * e}px,0) scale(${1.04 - 0.04 * e})`;
        atmo.style.transform = "none";
        atmo.style.opacity = String(1 - 0.35 * e);
        tint.style.opacity = String(clamp01((p - 0.25) / 0.75) * 0.38);

        const headFade = clamp01((p - 0.14) / 0.45);
        title.style.transform = `translate3d(0,${-24 * e}px,0) scale(${1 - 0.06 * headFade})`;
        title.style.opacity = String(1 - headFade);

        const footFade = clamp01((p - 0.04) / 0.32);
        foot.style.transform = `translate3d(0,${16 * footFade}px,0)`;
        foot.style.opacity = String(1 - footFade);
        return;
      }

      // Desktop cinematic camera pull-back with separated depth planes
      const z = 1.16 - 0.16 * e; // Smooth pull away from z=1.16 -> z=1.00
      const focalX = x0 + 640 * s;
      const focalY = y0 + 215 * s;
      const dx = focalX * (1 - z) + x0 * z;
      const dy = focalY * (1 - z) + y0 * z;

      // Midground architectural facade (keeps prominence across the transition)
      scene.style.transform = `translate3d(${dx - tx * 11}px,${dy - ty * 5 - 10 * e}px,0) scale(${s * z})`;
      stone.style.transform = "translate3d(0,0,0)";

      // Independent foreground lawn plane
      const lawnScale = 1.14 - 0.14 * e;
      lawn.style.transform = `translate3d(${(-tx * 14) / s}px,${(-ty * 4 - 16 * e) / s}px,0) scale(${lawnScale})`;

      // Distant sky & spire halo moving slower in depth
      const skyScale = 1.1 - 0.09 * e;
      sky.style.transform = `translate3d(${tx * 15}px,${ty * 7 - 20 * e}px,0) scale(${skyScale})`;
      atmo.style.transform = `translate3d(${tx * 8}px,${ty * 4 - 10 * e}px,0) scale(${1.12 - 0.12 * e})`;
      atmo.style.opacity = String(1 - 0.45 * e);

      // Progressive deepening tint as next section overlaps the hero
      tint.style.opacity = String(clamp01((p - 0.28) / 0.72) * 0.48);

      // Headline glides gently, scales down, and fades behind incoming cover edge
      const headProgress = clamp01((p - 0.18) / 0.54);
      title.style.transform = `translate3d(${tx * 6}px,${ty * 3 - 34 * e}px,0) scale(${1 - 0.1 * e})`;
      title.style.opacity = String(1 - easeOutCubic(headProgress));

      // Bottom supporting text + CTAs ease down & clear right ahead of cover sheet
      const footProgress = clamp01((p - 0.08) / 0.36);
      foot.style.transform = `translate3d(0,${22 * footProgress}px,0)`;
      foot.style.opacity = String(1 - easeOutCubic(footProgress));
    };

    const tick = () => {
      if (!active) return;
      computeScrollTarget();
      tx += (mx - tx) * 0.06;
      ty += (my - ty) * 0.06;
      curP += (targetP - curP) * 0.14;
      if (Math.abs(targetP - curP) < 0.0004) curP = targetP;

      applyTransforms(curP);

      // Pause rAF when scrolled completely past hero & values have settled
      const settledOffscreen = curP >= 0.999 && targetP >= 0.999;
      const settledMobile = phone && Math.abs(targetP - curP) < 0.001;
      if (!settledOffscreen && !settledMobile) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const ensureLoop = () => {
      if (active && !reducedMotion && !rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onScroll = () => {
      computeScrollTarget();
      ensureLoop();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!phone && e.pointerType === "mouse" && !reducedMotion && curP < 0.98) {
        mx = (e.clientX / window.innerWidth) * 2 - 1;
        my = (e.clientY / window.innerHeight) * 2 - 1;
        ensureLoop();
      }
    };

    const onResize = () => {
      layout();
      curP = targetP;
      applyTransforms(curP);
      ensureLoop();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize);

    layout();
    curP = targetP;
    applyTransforms(curP);
    if (!reducedMotion && curP < 0.999) {
      rafId = requestAnimationFrame(tick);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!active) return;
        layout();
        applyTransforms(curP);
      });
    }

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <section className="hero" ref={heroRef} aria-label="Introduction">
      <div className="layer sky" ref={skyRef} />
      <div className="wash" />
      <div className="hero-atmosphere" ref={atmoRef} aria-hidden="true" />

      <h1 ref={titleRef}>
        <span>Your world begins</span>
        <span>beyond borders.</span>
      </h1>

      <div className="scene" ref={sceneRef}>
        <img
          className="lawn"
          ref={lawnRef}
          src="/images/hero-lawn.webp"
          alt=""
          loading="eager"
          decoding="sync"
          fetchPriority="high"
        />
        <img
          className="stone"
          ref={stoneRef}
          src="/images/hero-stone.webp"
          alt="A stone college building with Gothic spires"
          loading="eager"
          decoding="sync"
          fetchPriority="high"
        />
      </div>

      <div className="scrim" aria-hidden="true" />
      <div className="hero-depth-tint" ref={tintRef} aria-hidden="true" />
      <div className="hero-grain" aria-hidden="true" />

      <div className="foot" ref={footRef}>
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
