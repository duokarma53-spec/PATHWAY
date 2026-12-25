"use client";

import React from "react";
import {
  useEducationUpdates,
  formatUpdateDate,
  formatLastUpdated,
  getCategoryDisplayLabel,
  getAnnouncementTypeLabel,
} from "@/lib/education-updates";
import { EditorialActionLink, EditorialKicker } from "@/components/ui/EditorialPrimitives";

export function EducationUpdatesSection() {
  const { items, lastUpdatedIso, loading, fromCache } = useEducationUpdates();
  const topUpdates = items.slice(0, 4);
  const lastUpdatedLabel = formatLastUpdated(lastUpdatedIso);

  // Choose explicitly featured official/admin update if available, otherwise lead with latest official update
  const featuredItem =
    topUpdates.find((item) => item.is_featured && item.source_type === "official") ??
    topUpdates.find((item) => item.is_featured) ??
    topUpdates.find((item) => item.source_type === "official") ??
    topUpdates[0] ??
    null;

  const secondaryItems = featuredItem
    ? topUpdates.filter((item) => item.id !== featuredItem.id)
    : [];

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
    <section className="updates-editorial" id="news">
      {structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
        />
      )}

      <div className="updates-editorial-shell">
        <div className="updates-masthead" data-reveal="">
          <div>
            <EditorialKicker>Exam &amp; Admission Bulletin</EditorialKicker>
            <h2 className="updates-heading">LATEST EDUCATION UPDATES</h2>
          </div>
          <div className="updates-masthead-aside">
            <p className="updates-lead">
              Stay informed about important examinations, admissions and opportunities that shape
              your future.
            </p>
            <div className="updates-timestamp">
              {lastUpdatedLabel
                ? `Last updated: ${lastUpdatedLabel}${fromCache ? " (cached)" : ""}`
                : "Scheduled check runs every 30 minutes."}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="updates-empty-state" data-reveal="">
            <p>Checking for verified examination and admission updates...</p>
          </div>
        ) : !featuredItem ? (
          <div className="updates-empty-state" data-reveal="">
            <p>
              Verified updates are published automatically after the next scheduled check. Visit the
              updates archive or message our counsellors for immediate exam dates.
            </p>
          </div>
        ) : (
          <div
            className={`updates-board ${secondaryItems.length === 0 ? "is-single" : ""}`}
            data-reveal=""
          >
            {/* Featured Editorial Dispatch — unified with /updates visual language */}
            <article className="editorial-featured">
              <div className="editorial-featured-meta">
                <span className="editorial-featured-cat">
                  {getCategoryDisplayLabel(featuredItem.category)}
                </span>
                <span className="editorial-meta-sep" aria-hidden="true">
                  /
                </span>
                <span className="editorial-featured-flag">
                  {getAnnouncementTypeLabel(featuredItem.source_type)}
                </span>
              </div>

              <time className="editorial-featured-date" dateTime={featuredItem.published_at}>
                {formatUpdateDate(featuredItem.published_at)}
              </time>

              <h3 className="editorial-featured-title">{featuredItem.headline}</h3>
              <p className="editorial-featured-desc">{featuredItem.description}</p>

              <div className="editorial-featured-foot">
                <em className="editorial-source">Source: {featuredItem.source_name}</em>
                <EditorialActionLink
                  href={featuredItem.article_url}
                  variant="inline"
                  tone="dark"
                  external
                >
                  Read full update
                </EditorialActionLink>
              </div>
            </article>

            {/* Secondary Hairline Ledger — unified with /updates */}
            {secondaryItems.length > 0 && (
              <div className="editorial-ledger" aria-label="Additional education updates">
                {secondaryItems.map((item) => (
                  <article key={item.id} className="editorial-row">
                    <div className="editorial-row-meta">
                      <span className="editorial-row-cat">
                        {getCategoryDisplayLabel(item.category)}
                      </span>
                      <span className="editorial-row-official">
                        {getAnnouncementTypeLabel(item.source_type)}
                      </span>
                      <time className="editorial-row-date" dateTime={item.published_at}>
                        {formatUpdateDate(item.published_at)}
                      </time>
                    </div>

                    <h3 className="editorial-row-title">{item.headline}</h3>
                    <p className="editorial-row-desc">{item.description}</p>

                    <div className="editorial-row-foot">
                      <em className="editorial-row-source">Source: {item.source_name}</em>
                      <EditorialActionLink
                        href={item.article_url}
                        variant="inline"
                        tone="light"
                        external
                      >
                        Read full update
                      </EditorialActionLink>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="updates-archive-bar" data-reveal="">
          <span className="updates-archive-note">
            Official notices prioritized across JEE, NEET, CUET, IELTS, and university admissions.
          </span>
          <EditorialActionLink href="/updates" variant="boxed" tone="light">
            View All Updates
          </EditorialActionLink>
        </div>
      </div>
    </section>
  );
}
