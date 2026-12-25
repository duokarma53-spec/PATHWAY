"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Home", key: "home" },
  { href: "/#services", label: "Services", key: "services" },
  { href: "/study-abroad", label: "Study abroad", key: "study-abroad" },
  { href: "/why-pathway", label: "Why Pathway", key: "why-pathway" },
  { href: "/updates", label: "Updates", key: "updates" },
  { href: "/#enquiry", label: "Contact", key: "contact" },
] as const;

export function SiteHeader() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [inContactView, setInContactView] = useState(false);
  const [scrollState, setScrollState] = useState<{ away: boolean; solid: boolean }>({
    away: false,
    solid: false,
  });

  useEffect(() => {
    setOpen(false);
    setInContactView(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const enquiryEl = document.getElementById("enquiry");
      if (enquiryEl) {
        const er = enquiryEl.getBoundingClientRect();
        setInContactView(er.top <= 180 && er.bottom >= 160);
      } else {
        setInContactView(false);
      }

      const sheetEl = document.querySelector<HTMLElement>(".home-sheet");
      const solid = sheetEl
        ? sheetEl.getBoundingClientRect().top <= 160
        : window.scrollY > 40;

      setScrollState({
        away: false,
        solid,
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

  const isLinkActive = (key: (typeof LINKS)[number]["key"]) => {
    if (pathname === "/" && inContactView) return key === "contact";
    if (key === "home") return pathname === "/";
    if (key === "study-abroad") return pathname === "/study-abroad";
    if (key === "why-pathway") return pathname === "/why-pathway";
    if (key === "updates") return pathname === "/updates" || pathname === "/news";
    return false;
  };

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
        <img
          src="/images/logo-sm.webp"
          alt="Pathway Education Consultancy"
          width={52}
          height={52}
          decoding="async"
        />
        <span>
          <b>Pathway</b>
          <small>Education Consultancy</small>
        </span>
      </Link>

      <nav className="pw-nav" aria-label="Main">
        {LINKS.map((item) => {
          const active = isLinkActive(item.key);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <Link className="talk" href="/#enquiry" onClick={() => setOpen(false)}>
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
