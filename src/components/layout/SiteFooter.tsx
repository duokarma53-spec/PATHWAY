"use client";

import React from "react";
import Link from "next/link";
import { openCookieSettingsPanel } from "@/lib/consent-manager";

export function SiteFooter() {
  return (
    <footer className="pw-footer" id="contact">
      <div className="cols">
        <div>
          <h2>Your world begins beyond borders.</h2>
        </div>

        <div>
          <h3>Explore</h3>
          <Link href="/">Home</Link>
          <Link href="/#services">Services</Link>
          <Link href="/study-abroad">Study abroad</Link>
          <Link href="/why-pathway">Why Pathway</Link>
          <Link href="/updates">Updates</Link>
          <Link href="/privacy-policy">Privacy Policy</Link>
          <a href="#contact">Contact</a>
        </div>

        <div>
          <h3>Talk to us</h3>
          <a href="tel:+917506284722">
            Ateka Chunawala
            <br />
            +91 75062 84722
          </a>
          <a href="https://wa.me/919409161562" target="_blank" rel="noopener noreferrer">
            Faizah Kutervaali
            <br />
            +91 94091 61562
          </a>
        </div>

        <div>
          <h3>Visit</h3>
          <a
            href="https://www.google.com/maps/search/?api=1&query=Pathway+Education+Consultancy+Godi+Road+Dahod"
            target="_blank"
            rel="noopener noreferrer"
          >
            1st Floor, Yusuf Corner,
            <br />
            Godi Road, Dahod 389151, Gujarat
          </a>
          <a
            href="https://www.instagram.com/pathwayeduconsultancy"
            target="_blank"
            rel="noopener noreferrer"
          >
            @pathwayeduconsultancy
          </a>
        </div>
      </div>

      <div className="end footer-legal-row">
        <p>© 2026 Pathway Education Consultancy</p>
        <div className="footer-legal-links">
          <Link href="/privacy-policy">Privacy Policy</Link>
          <span aria-hidden="true">·</span>
          <Link href="/privacy-policy#rights-request">Data Rights &amp; Consent Withdrawal</Link>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            className="footer-cookie-btn"
            onClick={openCookieSettingsPanel}
          >
            Cookie Settings
          </button>
        </div>
      </div>
    </footer>
  );
}
