"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, ChevronDown, Search, X } from "lucide-react";
import {
  EDUCATION_CATEGORIES,
  useEducationUpdates,
  formatUpdateDate,
  formatLastUpdated,
  getCategoryDisplayLabel,
  getAnnouncementTypeLabel,
} from "@/lib/education-updates";
import { CtaBand } from "@/components/sections/CtaBand";
import { EditorialActionLink, EditorialKicker } from "@/components/ui/EditorialPrimitives";

const PAGE_SIZE = 15;

export function UpdatesArchiveClient() {
  const { items, lastUpdatedIso, loading, fromCache } = useEducationUpdates();
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [query, setQuery] = useState("");
  const [pagination, setPagination] = useState<{ key: string; count: number }>({
    key: "All|newest|",
    count: PAGE_SIZE,
  });

  const filterKey = `${selectedCategory}|${sortOrder}|${query}`;
  const visibleCount = pagination.key === filterKey ? pagination.count : PAGE_SIZE;

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of EDUCATION_CATEGORIES) {
      counts[cat] = 0;
    }
    for (const item of items) {
      if (counts[item.category] !== undefined) {
        counts[item.category] += 1;
      }
    }
    return counts;
  }, [items]);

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

  // Select Featured Official Update on newest-first view without search filtering
  const featuredItem = useMemo(() => {
    if (sortOrder !== "newest" || query.trim() !== "" || filtered.length === 0) {
      return null;
    }
    return (
      filtered.find((item) => item.is_featured && item.source_type === "official") ??
      filtered.find((item) => item.source_type === "official") ??
      filtered.find((item) => item.is_featured) ??
      filtered[0]
    );
  }, [filtered, sortOrder, query]);

  const listItems = useMemo(() => {
    if (!featuredItem) return filtered;
    return filtered.filter((item) => item.id !== featuredItem.id);
  }, [filtered, featuredItem]);

  const visibleListItems = useMemo(() => {
    return listItems.slice(0, visibleCount);
  }, [listItems, visibleCount]);

  const hasActiveFilters = selectedCategory !== "All" || query.trim() !== "";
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

      <section className="updates-archive-page">
        <div className="updates-archive-shell">
          {/* 1. Editorial Page Header */}
          <header className="updates-archive-masthead">
            <div>
              <EditorialKicker>Official Notices &amp; Exam Bulletin</EditorialKicker>
              <h1 className="updates-archive-h1">Latest Education Updates</h1>
            </div>

            <div className="updates-archive-masthead-aside">
              <p className="updates-lead">
                Stay informed about important examinations, admissions and opportunities that shape
                your future.
              </p>
              <div className="updates-archive-meta-strip">
                <p className="updates-timestamp">
                  {lastUpdatedLabel
                    ? `Last updated: ${lastUpdatedLabel}${fromCache ? " (cached)" : ""}`
                    : "Updated automatically every 30 minutes."}
                </p>
                {!loading && items.length > 0 && (
                  <span className="updates-count-meta">
                    {items.length} {items.length === 1 ? "published update" : "published updates"}
                  </span>
                )}
              </div>
            </div>
          </header>

          {/* 2 & 3. Search, Sort & Compact Category Filter Strip */}
          <div className="updates-archive-toolbar" role="region" aria-label="Filter and search updates">
            <div className="updates-search-sort">
              <div className="updates-search-wrap">
                <Search size={16} className="updates-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search updates"
                  className="updates-search-input"
                  placeholder="Search exams, notices, or official sources..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <button
                    type="button"
                    className="updates-search-clear"
                    onClick={() => setQuery("")}
                    aria-label="Clear search query"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="updates-sort-actions">
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="updates-reset-btn"
                    onClick={() => {
                      setSelectedCategory("All");
                      setQuery("");
                    }}
                  >
                    Clear filters
                  </button>
                )}

                <div className="updates-sort-wrap">
                  <select
                    aria-label="Sort chronologically"
                    className="updates-sort-select"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                  <ChevronDown size={15} className="updates-sort-chevron" aria-hidden="true" />
                </div>
              </div>
            </div>

            <nav className="updates-cat-strip" aria-label="Category filters">
              <button
                type="button"
                className="updates-cat-tab"
                aria-pressed={selectedCategory === "All"}
                onClick={() => setSelectedCategory("All")}
              >
                <span>All</span>
                <span className="updates-cat-count">{items.length}</span>
              </button>

              {EDUCATION_CATEGORIES.map((cat) => {
                const count = categoryCounts[cat] ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    className="updates-cat-tab"
                    aria-pressed={selectedCategory === cat}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    <span>{getCategoryDisplayLabel(cat)}</span>
                    {count > 0 && <span className="updates-cat-count">{count}</span>}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* 4 & 5. Editorial Content Stream */}
          {loading ? (
            <div className="updates-archive-state" role="status">
              <p>Loading latest education updates...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="updates-archive-state">
              <p>
                {items.length === 0
                  ? "No verified announcements are published yet. New official updates sync every 30 minutes."
                  : "No updates match the selected category or search query."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="updates-reset-btn is-prominent"
                  onClick={() => {
                    setSelectedCategory("All");
                    setQuery("");
                  }}
                >
                  View all updates
                </button>
              )}
            </div>
          ) : (
            <div className="updates-archive-body">
              {/* Featured Official Update */}
              {featuredItem && (
                <div className="updates-featured-wrap" aria-labelledby="featured-update-heading">
                  <div className="updates-section-label">
                    <h2 id="featured-update-heading">Featured Update</h2>
                    <span>Latest official announcement</span>
                  </div>

                  <article className="updates-archive-featured">
                    <div className="updates-featured-top">
                      <div className="updates-featured-badges">
                        <span className="updates-featured-cat">
                          {getCategoryDisplayLabel(featuredItem.category)}
                        </span>
                        <span className="updates-featured-dot" aria-hidden="true" />
                        <span className="updates-featured-type">
                          {getAnnouncementTypeLabel(featuredItem.source_type)}
                        </span>
                      </div>

                      <time className="updates-featured-date" dateTime={featuredItem.published_at}>
                        {formatUpdateDate(featuredItem.published_at)}
                      </time>
                    </div>

                    <h3 className="updates-featured-title">{featuredItem.headline}</h3>
                    <p className="updates-featured-desc">{featuredItem.description}</p>

                    <div className="updates-featured-bottom">
                      <em className="updates-featured-source">
                        Source: {featuredItem.source_name}
                      </em>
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
                </div>
              )}

              {/* Regular Editorial Article Rows */}
              {listItems.length > 0 && (
                <div
                  className="updates-list-wrap"
                  aria-labelledby="all-updates-heading"
                >
                  <div className="updates-section-label">
                    <h2 id="all-updates-heading">
                      {featuredItem ? "All Dispatches" : "Matching Updates"}
                    </h2>
                    <span>
                      Showing {visibleListItems.length} of {listItems.length}
                    </span>
                  </div>

                  <div className="updates-ledger">
                    {visibleListItems.map((item) => (
                      <article key={item.id} className="updates-ledger-row">
                        <div className="updates-ledger-left">
                          <span className="updates-ledger-cat">
                            {getCategoryDisplayLabel(item.category)}
                          </span>
                          <time className="updates-ledger-date" dateTime={item.published_at}>
                            {formatUpdateDate(item.published_at)}
                          </time>
                          <span
                            className={`updates-ledger-type ${
                              item.source_type === "official" ? "is-official" : ""
                            }`}
                          >
                            {getAnnouncementTypeLabel(item.source_type)}
                          </span>
                        </div>

                        <div className="updates-ledger-center">
                          <h3 className="updates-ledger-title">
                            <a
                              href={item.article_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {item.headline}
                            </a>
                          </h3>
                          <p className="updates-ledger-desc">{item.description}</p>
                          <em className="updates-ledger-source">Source: {item.source_name}</em>
                        </div>

                        <div className="updates-ledger-right">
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

                  {listItems.length > visibleCount && (
                    <div className="updates-load-more-row">
                      <button
                        type="button"
                        className="editorial-action"
                        onClick={() =>
                          setPagination({ key: filterKey, count: visibleCount + PAGE_SIZE })
                        }
                      >
                        <span>
                          Show more updates ({listItems.length - visibleCount} remaining)
                        </span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <CtaBand />
    </>
  );
}
