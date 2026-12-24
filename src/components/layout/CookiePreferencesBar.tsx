"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  OPEN_SETTINGS_EVENT,
  readCookiePreferences,
  saveCookiePreferences,
} from "@/lib/consent-manager";

export function CookiePreferencesBar() {
  const [visible, setVisible] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [preferences, setPreferences] = useState(false);

  useEffect(() => {
    const existing = readCookiePreferences();
    let syncVisibility = () => {};

    if (!existing) {
      syncVisibility = () => {
        const hasHomeHero = Boolean(document.querySelector(".track"));
        if (!hasHomeHero || window.scrollY > 140) {
          setVisible(true);
        } else {
          setVisible(false);
        }
      };
      syncVisibility();
      window.addEventListener("scroll", syncVisibility, { passive: true });
    } else {
      setAnalytics(existing.analytics);
      setMarketing(existing.marketing);
      setPreferences(existing.preferences);
    }

    const handleOpen = () => {
      const latest = readCookiePreferences();
      if (latest) {
        setAnalytics(latest.analytics);
        setMarketing(latest.marketing);
        setPreferences(latest.preferences);
      }
      setCustomizeOpen(true);
      setVisible(true);
    };

    window.addEventListener(OPEN_SETTINGS_EVENT, handleOpen);
    return () => {
      window.removeEventListener("scroll", syncVisibility);
      window.removeEventListener(OPEN_SETTINGS_EVENT, handleOpen);
    };
  }, []);

  if (!visible) return null;

  const acceptAll = () => {
    saveCookiePreferences({ analytics: true, marketing: true, preferences: true });
    setCustomizeOpen(false);
    setVisible(false);
  };

  const rejectOptional = () => {
    saveCookiePreferences({ analytics: false, marketing: false, preferences: false });
    setAnalytics(false);
    setMarketing(false);
    setPreferences(false);
    setCustomizeOpen(false);
    setVisible(false);
  };

  const saveCustom = () => {
    saveCookiePreferences({ analytics, marketing, preferences });
    setCustomizeOpen(false);
    setVisible(false);
  };

  return (
    <aside className="cookie-bar" role="dialog" aria-label="Cookie and storage preferences">
      <div className="cookie-bar-head">
        <strong>Cookie &amp; Privacy Preferences</strong>
        <p>
          Essential storage keeps security checks and your preferences working. Optional categories
          remain off unless you choose to enable them.{" "}
          <Link href="/privacy-policy" className="policy-inline-link">
            Privacy Policy
          </Link>
        </p>
      </div>

      {customizeOpen && (
        <div className="cookie-categories">
          <label className="cookie-cat-row">
            <input type="checkbox" checked disabled />
            <span>
              <strong>Essential</strong> — Required for form security tokens and saving these
              preferences.
            </span>
          </label>
          <label className="cookie-cat-row">
            <input
              type="checkbox"
              checked={preferences}
              onChange={(e) => setPreferences(e.target.checked)}
            />
            <span>
              <strong>Preferences</strong> — Remembers update filters and viewing choices.
            </span>
          </label>
          <label className="cookie-cat-row">
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
            />
            <span>
              <strong>Analytics</strong> — Helps understand overall page usage without
              fingerprinting.
            </span>
          </label>
          <label className="cookie-cat-row">
            <input
              type="checkbox"
              checked={marketing}
              onChange={(e) => setMarketing(e.target.checked)}
            />
            <span>
              <strong>Marketing</strong> — Measures outreach campaign effectiveness.
            </span>
          </label>
        </div>
      )}

      <div className="cookie-actions">
        <button type="button" className="cookie-btn secondary" onClick={rejectOptional}>
          Reject Optional
        </button>
        {customizeOpen ? (
          <button type="button" className="cookie-btn primary" onClick={saveCustom}>
            Save Preferences
          </button>
        ) : (
          <button
            type="button"
            className="cookie-btn secondary"
            onClick={() => setCustomizeOpen(true)}
          >
            Customize
          </button>
        )}
        <button type="button" className="cookie-btn primary" onClick={acceptAll}>
          Accept All
        </button>
      </div>
    </aside>
  );
}
