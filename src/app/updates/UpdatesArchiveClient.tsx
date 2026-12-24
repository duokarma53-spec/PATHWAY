"use client";

import React, { useMemo, useState } from "react";
import {
  EDUCATION_CATEGORIES,
  useEducationUpdates,
  formatUpdateDate,
  formatLastUpdated,
} from "@/lib/education-updates";
import { CtaBand } from "@/components/sections/CtaBand";

export function UpdatesArchiveClient() {
  const { items, lastUpdatedIso, loading, fromCache } = useEducationUpdates();
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) return false;
      if (q) {
        return (
          item.headline.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.source_name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const ta = new Date(a.published_at).getTime();
      const tb = new Date(b.published_at).getTime();
      return sortOrder === "newest" ? tb - ta : ta - tb;
    });
  }, [items, selectedCategory, sortOrder, query]);

  const lastUpdatedLabel = formatLastUpdated(lastUpdatedIso);

  const structuredData =
    filtered.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Latest Education Updates Archive — Pathway Education Consultancy",
          description:
            "Verified JEE Main, JEE Advanced, NEET UG, CUET UG/PG, UGC NET, IELTS, Study Abroad, Admissions, and Scholarship updates.",
          mainEntity: filtered.slice(0, 20).map((item) => ({
            "@type": "Article",
            headline: item.headline,
            description: item.description,
            datePublished: item.published_at,
            articleSection: item.category,
            url: item.article_url,
            publisher: {
              "@type": "Organization",
              name: item.source_name,
            },
          })),
        }
      : null;

  return (
    <>
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
      )}

      <section className="aura" style={{ paddingTop: "clamp(130px, 18vh, 200px)" }}>
        <div className="split">
          <div>
            <span className="updates-kicker">Official Notices &amp; Exam Bulletin</span>
            <h1 style={{ fontSize: "clamp(34px, 4.4vw, 64px)" }}>
              Latest Education Updates
            </h1>
          </div>
          <div>
            <p className="lead">
              Stay informed about important examinations, admissions and opportunities that shape
              your future.
            </p>
            <p className="updates-timestamp" style={{ marginTop: "12px" }}>
              {lastUpdatedLabel
                ? `Last updated: ${lastUpdatedLabel}${fromCache ? " (cached)" : ""}`
                : "Updated automatically every 30 minutes."}
            </p>
          </div>
        </div>

        <div className="archive-controls">
          <div className="filters" style={{ marginBottom: 0 }}>
            <button
              type="button"
              aria-pressed={selectedCategory === "All"}
              onClick={() => setSelectedCategory("All")}
            >
              All ({items.length})
            </button>
            {EDUCATION_CATEGORIES.map((cat) => {
              const count = items.filter((i) => i.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={selectedCategory === cat}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat} {count > 0 ? `(${count})` : ""}
                </button>
              );
            })}
          </div>

          <div className="archive-inputs">
            <input
              type="search"
              aria-label="Search updates"
              className="archive-input"
              placeholder="Search updates..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              aria-label="Sort chronologically"
              className="archive-select"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
        </div>

        <div className="news" style={{ marginTop: "24px" }}>
          {loading ? (
            <div className="update-card" style={{ gridTemplateColumns: "1fr" }}>
              <p style={{ marginTop: 0 }}>Loading latest education updates...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="update-card" style={{ gridTemplateColumns: "1fr" }}>
              <p style={{ marginTop: 0 }}>
                {items.length === 0
                  ? "No verified announcements are published yet. New official updates sync every 30 minutes."
                  : "No updates match the selected category or search query."}
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <article key={item.id} className="update-card lit">
                <div className="updates-meta-col">
                  <span className="cat-badge">{item.category}</span>
                  {item.source_type === "official" && (
                    <span className="official-badge">Official announcement</span>
                  )}
                  <time className="update-date" dateTime={item.published_at}>
                    {formatUpdateDate(item.published_at)}
                  </time>
                </div>

                <div>
                  <h3>{item.headline}</h3>
                  <p>{item.description}</p>
                </div>

                <div className="update-card-right">
                  <em className="update-source">Source: {item.source_name}</em>
                  <a
                    className="read-more-btn"
                    href={item.article_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Read More
                  </a>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      <CtaBand />
    </>
  );
}
