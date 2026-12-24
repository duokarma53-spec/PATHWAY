"use client";

import React from "react";
import Link from "next/link";
import {
  useEducationUpdates,
  formatUpdateDate,
  formatLastUpdated,
} from "@/lib/education-updates";

export function EducationUpdatesSection() {
  const { items, lastUpdatedIso, loading, fromCache } = useEducationUpdates();
  const topUpdates = items.slice(0, 4);
  const lastUpdatedLabel = formatLastUpdated(lastUpdatedIso);

  const structuredData =
    topUpdates.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Latest Education Updates — Pathway Education Consultancy",
          description:
            "Stay informed about important examinations, admissions and opportunities that shape your future.",
          mainEntity: topUpdates.map((item) => ({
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
    <section className="band-mist" id="news">
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
      )}

      <div className="split">
        <div>
          <span className="updates-kicker">Exam &amp; Admission Bulletin</span>
          <h2>LATEST EDUCATION UPDATES</h2>
        </div>
        <p className="lead">
          Stay informed about important examinations, admissions and opportunities that shape your
          future.
        </p>
      </div>

      <div className="news">
        {loading ? (
          <div className="update-card" style={{ gridTemplateColumns: "1fr" }}>
            <p style={{ marginTop: 0 }}>Checking for verified examination and admission updates...</p>
          </div>
        ) : topUpdates.length === 0 ? (
          <div className="update-card" style={{ gridTemplateColumns: "1fr" }}>
            <p style={{ marginTop: 0 }}>
              Verified updates are published automatically after the next scheduled check. Visit the
              updates archive or message our counsellors for immediate exam dates.
            </p>
          </div>
        ) : (
          topUpdates.map((item) => (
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

      <div className="updates-footer-row">
        <div className="updates-timestamp">
          {lastUpdatedLabel
            ? `Last updated: ${lastUpdatedLabel}${fromCache ? " (cached)" : ""}`
            : "Scheduled check runs every 30 minutes."}
        </div>
        <Link className="btn main" href="/updates">
          View All Updates
        </Link>
      </div>
    </section>
  );
}
