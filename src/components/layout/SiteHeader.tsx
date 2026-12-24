"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home", match: (p: string) => p === "/" },
  { href: "/#services", label: "Services", match: () => false },
  { href: "/study-abroad", label: "Study abroad", match: (p: string) => p === "/study-abroad" },
  { href: "/why-pathway", label: "Why Pathway", match: (p: string) => p === "/why-pathway" },
  { href: "/updates", label: "Updates", match: (p: string) => p === "/updates" || p === "/news" },
  { href: "#contact", label: "Contact", match: () => false },
];

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [scrollState, setScrollState] = useState<{ away: boolean; solid: boolean }>({
    away: false,
    solid: false,
  });
  const navRef = useRef<HTMLElement>(null);
  const dropRef = useRef<HTMLElement>(null);

  const flowTo = (anchor: HTMLAnchorElement | null) => {
    const drop = dropRef.current;
    if (!drop) return;
    if (!anchor) {
      drop.style.opacity = "0";
      return;
    }
    drop.style.opacity = "1";
    drop.style.width = `${anchor.offsetWidth}px`;
    drop.style.transform = `translateX(${anchor.offsetLeft}px)`;
  };

  const resetDrop = () => {
    const nav = navRef.current;
    if (!nav) return;
    const current = nav.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
    flowTo(current);
  };

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const track = document.querySelector<HTMLElement>(".track");
      if (!track) {
        setScrollState({ away: false, solid: window.scrollY > 30 });
        return;
      }
      const hero = track.querySelector<HTMLElement>(".hero");
      const H = hero ? hero.clientHeight : window.innerHeight;
      const r = track.getBoundingClientRect();
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const p = still ? 0 : Math.min(1, Math.max(0, -r.top / (r.height - H || 1)));
      const past = r.bottom <= 90;
      setScrollState({
        solid: past,
        away: !past && p > 0.12 && !open,
      });
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [open, pathname]);

  useEffect(() => {
    const onResize = () => resetDrop();
    resetDrop();
    window.addEventListener("resize", onResize);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(resetDrop);
    }
    return () => window.removeEventListener("resize", onResize);
  });

  const classes = [
    "pw-header",
    scrollState.solid ? "solid" : "",
    scrollState.away ? "away" : "",
    open ? "open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <header className={classes}>
      <Link className="brand" href="/">
        <img src="/images/logo.png" alt="Pathway Education Consultancy" />
        <span>
          <b>Pathway</b>
          <small>Education Consultancy</small>
        </span>
      </Link>

      <nav
        ref={navRef}
        className="pw-nav"
        aria-label="Main"
        onPointerLeave={resetDrop}
      >
        {LINKS.map((item) => {
          const isCurrent = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isCurrent ? "page" : undefined}
              onClick={() => setOpen(false)}
              onPointerEnter={(e) => flowTo(e.currentTarget)}
              onFocus={(e) => flowTo(e.currentTarget)}
            >
              {item.label}
            </Link>
          );
        })}
        <i ref={dropRef} className="drop" aria-hidden="true" />
      </nav>

      <Link className="btn talk" href="/#enquiry" onClick={() => setOpen(false)}>
        Talk to a counsellor
      </Link>
      <button
        type="button"
        className="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        Menu
      </button>
    </header>
  );
}
