"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Phone, MapPin } from "lucide-react";
import { openCookieSettingsPanel } from "@/lib/consent-manager";

function InstagramGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r=".6" fill="currentColor" />
    </svg>
  );
}

function WhatsAppGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z" />
      <path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l.8-1.6-2.3-1-.9.9c-1.2-.5-2.1-1.4-2.6-2.6l.9-.9-1-2.3z" />
    </svg>
  );
}

export function SiteFooter() {
  return (
    <footer className="pw-footer-dark" id="contact">
      <div className="footer-photo-right" aria-hidden="true" />
      <div className="footer-dark-overlay" aria-hidden="true" />

      <div className="footer-inner">
        <div className="footer-cols">
          {/* Column 1 — Branding */}
          <div className="footer-col footer-brand-col">
            <Link className="footer-brand" href="/">
              <span className="footer-logo-ring">
                <img
                  src="/images/logo-sm.webp"
                  alt="Pathway Education Consultancy"
                  width={48}
                  height={48}
                  loading="lazy"
                  decoding="async"
                />
              </span>
              <span>
                <b>Pathway</b>
                <small>Education Consultancy</small>
              </span>
            </Link>

            <p className="footer-tagline">Your journey. Your future. Our guidance.</p>
            <div className="footer-accent-rule" aria-hidden="true" />
            <p className="footer-desc">
              International education consultancy helping students achieve their global aspirations.
            </p>

            <div className="footer-socials" aria-label="Social and messaging links">
              <a
                href="https://www.instagram.com/pathwayeduconsultancy"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
              >
                <InstagramGlyph />
              </a>
              <a
                href="https://wa.me/919409161562"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
              >
                <WhatsAppGlyph />
              </a>
            </div>
          </div>

          {/* Column 2 — Quick Links */}
          <div className="footer-col">
            <h3 className="footer-col-heading">Quick Links</h3>
            <div className="footer-link-list">
              <Link href="/">
                <ChevronRight size={14} aria-hidden="true" />
                <span>Home</span>
              </Link>
              <Link href="/#services">
                <ChevronRight size={14} aria-hidden="true" />
                <span>Services</span>
              </Link>
              <Link href="/study-abroad">
                <ChevronRight size={14} aria-hidden="true" />
                <span>Study abroad</span>
              </Link>
              <Link href="/why-pathway">
                <ChevronRight size={14} aria-hidden="true" />
                <span>Why Pathway</span>
              </Link>
              <Link href="/updates">
                <ChevronRight size={14} aria-hidden="true" />
                <span>Updates</span>
              </Link>
              <Link href="/#enquiry">
                <ChevronRight size={14} aria-hidden="true" />
                <span>Contact</span>
              </Link>
            </div>
          </div>

          {/* Column 3 — Legal */}
          <div className="footer-col">
            <h3 className="footer-col-heading">Legal</h3>
            <div className="footer-link-list">
              <Link href="/privacy-policy">
                <ChevronRight size={14} aria-hidden="true" />
                <span>Privacy Policy</span>
              </Link>
              <Link href="/privacy-policy#rights-request">
                <ChevronRight size={14} aria-hidden="true" />
                <span>Data Rights &amp; Consent Withdrawal</span>
              </Link>
              <button
                type="button"
                className="footer-link-btn"
                onClick={openCookieSettingsPanel}
              >
                <ChevronRight size={14} aria-hidden="true" />
                <span>Cookie Settings</span>
              </button>
            </div>
          </div>

          {/* Column 4 — Get in Touch */}
          <div className="footer-col footer-touch-col">
            <h3 className="footer-col-heading">Get in Touch</h3>
            <div className="footer-touch-list">
              <a href="tel:+917506284722" className="footer-touch-row">
                <span className="footer-touch-icon" aria-hidden="true">
                  <Phone size={15} strokeWidth={1.8} />
                </span>
                <span>+91 75062 84722</span>
              </a>

              <a
                href="https://wa.me/919409161562"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-touch-row"
              >
                <span className="footer-touch-icon" aria-hidden="true">
                  <WhatsAppGlyph />
                </span>
                <span>+91 94091 61562</span>
              </a>

              <a
                href="https://www.google.com/maps/search/?api=1&query=Pathway+Education+Consultancy+Godi+Road+Dahod"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-touch-row"
              >
                <span className="footer-touch-icon" aria-hidden="true">
                  <MapPin size={15} strokeWidth={1.8} />
                </span>
                <span>
                  1st Floor, Yusuf Corner,
                  <br />
                  Godi Road, Dahod 389151,
                  <br />
                  Gujarat.
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Footer Bar */}
      <div className="footer-bottom-bar">
        <div className="footer-bottom-inner">
          <p>© 2026 Pathway Education Consultancy. All rights reserved.</p>
          <p className="footer-built-by">
            Built for a brighter future — <span>Pathway</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
