"use client";

import React, { useEffect, useRef } from "react";

interface PageBannerProps {
  line1: string;
  line2: string;
  note: string;
  styleVars?: React.CSSProperties;
}

export function PageBanner({ line1, line2, note, styleVars }: PageBannerProps) {
  const boxRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const scene = sceneRef.current;
    const h1 = h1Ref.current;
    if (!box || !scene || !h1) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let s = 1;
    let x0 = 0;
    let y0 = 0;
    let mx = 0;
    let my = 0;
    let tx = 0;
    let ty = 0;
    let rafId = 0;
    let inView = true;
    let active = true;

    const draw = () => {
      if (!scene) return;
      scene.style.transform = `translate3d(${x0 - tx * 10}px,${y0 - ty * 5}px,0) scale(${s})`;
    };

    const layout = () => {
      if (!box || !h1 || !h1.parentElement) return;
      const W = box.clientWidth;
      const H = box.clientHeight;
      const phone = W < 760;
      const size = phone ? Math.min(W * 0.098, 56) : Math.min(W * 0.066, H * 0.12, 128);
      h1.style.fontSize = `${size}px`;
      const top = phone ? 116 : Math.max(112, H * 0.14);
      h1.parentElement.style.top = `${top}px`;
      const tips = top + h1.offsetHeight - size * (phone ? 0.1 : 0.45);
      s = Math.max((W / 1280) * 1.02, (H - tips) / 600);
      x0 = (W - 1280 * s) / 2;
      y0 = tips - 12 * s;
      if (y0 + 568 * s < H) y0 = H - 568 * s;
      draw();
    };

    const frame = () => {
      if (!active || !inView) {
        rafId = 0;
        return;
      }
      tx += (mx - tx) * 0.06;
      ty += (my - ty) * 0.06;
      draw();
      if (Math.abs(mx - tx) > 0.001 || Math.abs(my - ty) > 0.001) {
        rafId = requestAnimationFrame(frame);
      } else {
        rafId = 0;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (window.innerWidth < 760 || e.pointerType !== "mouse" || still || !inView) return;
      mx = (e.clientX / window.innerWidth) * 2 - 1;
      my = (e.clientY / window.innerHeight) * 2 - 1;
      if (!rafId) rafId = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
      },
      { rootMargin: "100px 0px" }
    );

    io.observe(box);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", layout);
    layout();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (active) layout();
      });
    }

    return () => {
      active = false;
      io.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", layout);
    };
  }, []);

  return (
    <section className="banner" ref={boxRef} style={styleVars}>
      <div className="wash" />
      <div className="copy">
        <h1 ref={h1Ref}>
          <span>{line1}</span>
          <span>{line2}</span>
        </h1>
      </div>
      <div className="scene" ref={sceneRef}>
        <img className="lawn" src="/images/hero-lawn.webp" alt="" decoding="async" />
        <img
          className="stone"
          src="/images/hero-stone.webp"
          alt="A stone college building with Gothic spires"
          decoding="async"
        />
      </div>
      <div className="note glass">{note}</div>
    </section>
  );
}
