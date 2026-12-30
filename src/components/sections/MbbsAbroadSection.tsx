"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, MapPin, Search, X } from "lucide-react";
import { EditorialKicker } from "@/components/ui/EditorialPrimitives";

export interface MbbsUniversityEntry {
  id: string;
  name: string;
  abbr: string;
  country: MbbsCountry;
  location: string;
  programme: string;
  /** Optional verified campus photograph path (leave unset until verified asset is added). */
  imageUrl?: string;
  /** Set when brochure wording differs slightly and may need owner confirmation. */
  needsReviewNote?: string;
}

export type MbbsCountry =
  | "Kyrgyzstan"
  | "Kazakhstan"
  | "Georgia"
  | "Tajikistan"
  | "Russia"
  | "Vietnam";

const MBBS_COUNTRIES: MbbsCountry[] = [
  "Kazakhstan",
  "Kyrgyzstan",
  "Georgia",
  "Tajikistan",
  "Russia",
  "Vietnam",
];

// Listed strictly from the supplied brochure. No unverified accreditations,
// rankings, fees, affiliations, or unrelated stock campus photographs.
export const MBBS_UNIVERSITIES: MbbsUniversityEntry[] = [
  // KYRGYZSTAN
  {
    id: "kg-ihsm",
    name: "International Higher School of Medicine (IHSM)",
    abbr: "IHSM",
    country: "Kyrgyzstan",
    location: "Kyrgyzstan",
    programme: "MBBS",
    imageUrl: "/images/mbbs/ihsm.jpg",
  },
  {
    id: "kg-ihsm-iuk-tokmok",
    name: "International Higher School of Medicine (IUK) — Tokmok Campus",
    abbr: "IUK",
    country: "Kyrgyzstan",
    location: "Tokmok, Kyrgyzstan",
    programme: "MBBS",
    needsReviewNote: "Brochure label flagged for naming confirmation (IHSM / IUK Tokmok Campus).",
  },
  {
    id: "kg-ksma",
    name: "Kyrgyz State Medical Academy (KSMA)",
    abbr: "KSMA",
    country: "Kyrgyzstan",
    location: "Kyrgyzstan",
    programme: "MBBS",
  },
  {
    id: "kg-iuk-city",
    name: "International University of Kyrgyzstan (IUK) — City Campus",
    abbr: "IUK",
    country: "Kyrgyzstan",
    location: "Kyrgyzstan",
    programme: "MBBS",
    imageUrl: "/images/mbbs/iuk-city.jpg",
  },

  // KAZAKHSTAN
  {
    id: "kz-cism",
    name: "Caspian International School of Medicine (CISM)",
    abbr: "CISM",
    country: "Kazakhstan",
    location: "Kazakhstan",
    programme: "MBBS",
  },
  {
    id: "kz-ksu",
    name: "Kokshetau State University (KSU)",
    abbr: "KSU",
    country: "Kazakhstan",
    location: "Kazakhstan",
    programme: "MBBS",
  },

  // GEORGIA
  {
    id: "ge-gau",
    name: "Georgian American University (GAU)",
    abbr: "GAU",
    country: "Georgia",
    location: "Georgia",
    programme: "MBBS",
  },
  {
    id: "ge-eeu",
    name: "East European University (EEU)",
    abbr: "EEU",
    country: "Georgia",
    location: "Georgia",
    programme: "MBBS",
  },

  // TAJIKISTAN
  {
    id: "tj-atsmu",
    name: "Avicenna Tajik State Medical University (ATSMU)",
    abbr: "ATSMU",
    country: "Tajikistan",
    location: "Tajikistan",
    programme: "MBBS",
    imageUrl: "/images/mbbs/atsmu.jpg",
  },

  // RUSSIA
  {
    id: "ru-susu",
    name: "South Ural State University",
    abbr: "SUSU",
    country: "Russia",
    location: "Russia",
    programme: "MBBS",
    imageUrl: "/images/mbbs/susu.jpg",
  },
  {
    id: "ru-bsmu",
    name: "Bashkir State Medical University",
    abbr: "BSMU",
    country: "Russia",
    location: "Russia",
    programme: "MBBS",
    imageUrl: "/images/mbbs/bsmu.jpg",
  },

  // VIETNAM
  {
    id: "vn-ctump",
    name: "Can Tho University of Medicine & Pharmacy",
    abbr: "CTUMP",
    country: "Vietnam",
    location: "Vietnam",
    programme: "MBBS",
  },
];

function buildEnquiryHref(uni: MbbsUniversityEntry): string {
  const params = new URLSearchParams({
    stream: "Science",
    course: "Medical",
    preference: "International",
    country: uni.country,
    institution: uni.name,
  });
  return `/?${params.toString()}#enquiry`;
}

export function MbbsAbroadSection() {
  const [selectedCountry, setSelectedCountry] = useState<MbbsCountry | "All">("All");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredUniversities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MBBS_UNIVERSITIES.filter((uni) => {
      const matchCountry = selectedCountry === "All" || uni.country === selectedCountry;
      if (!matchCountry) return false;
      if (!q) return true;
      return (
        uni.name.toLowerCase().includes(q) ||
        uni.abbr.toLowerCase().includes(q) ||
        uni.country.toLowerCase().includes(q) ||
        uni.location.toLowerCase().includes(q)
      );
    });
  }, [selectedCountry, searchQuery]);

  const groupedByCountry = useMemo(() => {
    const order: MbbsCountry[] = [
      "Kyrgyzstan",
      "Kazakhstan",
      "Georgia",
      "Tajikistan",
      "Russia",
      "Vietnam",
    ];
    return order
      .map((country) => ({
        country,
        universities: filteredUniversities.filter((u) => u.country === country),
      }))
      .filter((group) => group.universities.length > 0);
  }, [filteredUniversities]);

  return (
    <section id="mbbs-abroad" className="mbbs-section">
      <div className="mbbs-container">
        {/* Editorial Introduction */}
        <div className="mbbs-intro">
          <div className="mbbs-intro-copy">
            <EditorialKicker>INTERNATIONAL MEDICAL EDUCATION</EditorialKicker>
            <h2 className="mbbs-heading">
              Your Journey to Becoming a Doctor Starts <em>Here.</em>
            </h2>
            <p className="mbbs-lead">
              Explore international medical universities and colleges offering MBBS programmes
              across multiple destinations. Discover your options and speak with our counsellors
              for guidance.
            </p>
            <a href="#mbbs-directory" className="mbbs-hero-cta">
              <span>Explore MBBS Universities</span>
              <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Interactive Filter & Search Controls */}
        <div id="mbbs-directory" className="mbbs-controls">
          <div
            className="mbbs-filter-strip"
            role="tablist"
            aria-label="Filter MBBS universities by country"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCountry === "All"}
              className={`mbbs-filter-pill ${selectedCountry === "All" ? "is-active" : ""}`}
              onClick={() => setSelectedCountry("All")}
            >
              All Countries
            </button>
            {MBBS_COUNTRIES.map((country) => {
              const active = selectedCountry === country;
              return (
                <button
                  key={country}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`mbbs-filter-pill ${active ? "is-active" : ""}`}
                  onClick={() => setSelectedCountry(country)}
                >
                  {country}
                </button>
              );
            })}
          </div>

          <div className="mbbs-search-wrap">
            <Search size={16} strokeWidth={1.8} className="mbbs-search-icon" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search MBBS universities by name"
              placeholder="Search university by name or abbreviation..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                className="mbbs-search-clear"
                onClick={() => setSearchQuery("")}
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* University Directory Grouped by Country */}
        {groupedByCountry.length === 0 ? (
          <div className="mbbs-empty">
            <p>No universities matched &ldquo;{searchQuery.trim()}&rdquo;.</p>
            <button
              type="button"
              className="mbbs-reset-btn"
              onClick={() => {
                setSearchQuery("");
                setSelectedCountry("All");
              }}
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mbbs-groups">
            {groupedByCountry.map((group) => (
              <div key={group.country} className="mbbs-group">
                <div className="mbbs-group-header">
                  <span className="mbbs-group-line" aria-hidden="true" />
                  <h3 className="mbbs-group-title">{group.country}</h3>
                  <span className="mbbs-group-count">
                    {group.universities.length}{" "}
                    {group.universities.length === 1 ? "institution" : "institutions"}
                  </span>
                </div>

                <div className="mbbs-grid">
                  {group.universities.map((uni) => (
                    <article key={uni.id} className="mbbs-card">
                      {/* Campus photograph or tasteful neutral architectural placeholder */}
                      <div className="mbbs-card-media">
                        {uni.imageUrl ? (
                          <img
                            src={uni.imageUrl}
                            alt={`${uni.name} campus`}
                            className="mbbs-card-img"
                            loading="lazy"
                          />
                        ) : (
                          <div
                            className="mbbs-card-placeholder"
                            aria-label={`${uni.name} institutional emblem`}
                          >
                            <span className="mbbs-placeholder-country">{uni.country}</span>
                            <span className="mbbs-placeholder-abbr">{uni.abbr}</span>
                            <span className="mbbs-placeholder-mark">
                              <Building2 size={14} strokeWidth={1.6} aria-hidden="true" />
                              <span>Campus photograph pending verification</span>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mbbs-card-body">
                        <div className="mbbs-card-meta">
                          <span className="mbbs-card-loc">
                            <MapPin size={13} strokeWidth={1.8} aria-hidden="true" />
                            {uni.location}
                          </span>
                          <span className="mbbs-card-prog">Programme: {uni.programme}</span>
                        </div>

                        <h4 className="mbbs-card-name">{uni.name}</h4>

                        <Link
                          href={buildEnquiryHref(uni)}
                          className="mbbs-card-cta"
                        >
                          <span>Discuss this university</span>
                          <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
