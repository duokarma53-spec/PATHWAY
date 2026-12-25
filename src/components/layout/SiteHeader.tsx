"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";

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
  const headerRef = useRef<HTMLElement>(null);
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const [inContactView, setInContactView] = useState(false);
  const [scrollState, setScrollState] = useState<{ away: boolean; solid: boolean }>({
    away: false,
    solid: false,
  });

  const open = openForPath === pathname;
  const closeMenu = () => setOpenForPath(null);
  const toggleMenu = () => setOpenForPath((prev) => (prev === pathname ? null : pathname));

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [open]);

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
    <header ref={headerRef} className={classes}>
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
              onClick={closeMenu}
            >
              {item.label}
            </Link>
          );
        })}

        <Link
          href="/#enquiry"
          className="nav-mobile-cta"
          onClick={closeMenu}
        >
          <span>Talk to a counsellor</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </nav>

      <Link className="talk" href="/#enquiry" onClick={closeMenu}>
        Talk to a counsellor
      </Link>
      <button
        type="button"
        className="menu"
        aria-expanded={open}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        onClick={toggleMenu}
      >
        {open ? "Close" : "Menu"}
      </button>
    </header>
  );
}
