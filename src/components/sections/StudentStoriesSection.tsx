"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { EditorialKicker } from "@/components/ui/EditorialPrimitives";

interface StoryItem {
  id: string;
  quote: string;
  student: string;
  pathway: string;
}

const COUNSELLING_PRINCIPLES = [
  {
    id: "principle-1",
    quote:
      "Every student's background and goal is different — we compare course structures, entry criteria, total tuition and living costs openly before you apply.",
    title: "Course & Cost Transparency",
    detail: "Matched directly to your academic profile and long-term career path",
  },
  {
    id: "principle-2",
    quote:
      "From forms and document preparation to visa checklists and pre-departure arrangements, the same counselling team stays with you throughout the process.",
    title: "End-to-End Continuity",
    detail: "Accessible, honest support from first talk to departure",
  },
] as const;

export function StudentStoriesSection() {
  const [stories, setStories] = useState<StoryItem[]>([]);

  useEffect(() => {
    let active = true;
    supabase
      .from("success_stories")
      .select("id, student_name, course, country, university, quote")
      .eq("is_published", true)
      .order("display_order", { ascending: true })
      .limit(3)
      .then(({ data, error }) => {
        if (!active || error || !data || data.length === 0) return;
        const mapped: StoryItem[] = data.map((row) => ({
          id: String(row.id),
          quote: row.quote || "Verified student progression story.",
          student: String(row.student_name || "Pathway Student"),
          pathway: [row.course, row.university, row.country].filter(Boolean).join(" · "),
        }));
        setStories(mapped);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasPublishedStories = stories.length > 0;
  const featured = hasPublishedStories ? stories[0] : null;
  const supporting = hasPublishedStories ? stories.slice(1) : [];

  if (!hasPublishedStories) {
    return (
      <section
        id="stories"
        className="stories-editorial"
        aria-label="Pathway counselling approach"
      >
        <div className="stories-shell">
          <div className="stories-head" data-reveal="">
            <div>
              <EditorialKicker>Counselling Approach</EditorialKicker>
              <h2 className="stories-heading">
                Honest advising, built <em>around your goals</em>
              </h2>
            </div>
            <p className="stories-lead">
              Every student starts from a different academic record and budget — our Dahod
              counsellors focus on clear, practical guidance without one-size-fits-all advice.
            </p>
          </div>

          <div className="stories-board">
            <article className="story-featured" data-reveal="">
              <div className="story-featured-top">
                <span className="story-quote-mark" aria-hidden="true">
                  &ldquo;
                </span>
                <span className="story-featured-label">01 / Student First</span>
              </div>

              <p className="story-featured-quote">
                We start with your marks, interests, and budget — then build a clear shortlist with
                plain reasons for every university and country.
              </p>

              <div className="story-featured-caption">
                <strong className="story-student-name">Pathway Education Consultancy</strong>
                <span className="story-student-pathway">
                  One-to-one student and parent advising in Dahod and online
                </span>
              </div>
            </article>

            <div className="stories-supporting" aria-label="Core counselling principles">
              {COUNSELLING_PRINCIPLES.map((item, idx) => (
                <article
                  key={item.id}
                  className="story-supporting-item"
                  data-reveal=""
                  data-reveal-delay={`${(idx + 1) * 70}ms`}
                >
                  <div className="story-item-head">
                    <span className="story-item-num">0{idx + 2}</span>
                  </div>

                  <p className="story-supporting-quote">{item.quote}</p>

                  <div className="story-supporting-caption">
                    <strong className="story-student-name">{item.title}</strong>
                    <span className="story-student-pathway">{item.detail}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="stories"
      className="stories-editorial"
      aria-label="Student stories and testimonials"
    >
      <div className="stories-shell">
        <div className="stories-head" data-reveal="">
          <div>
            <EditorialKicker>Student Stories</EditorialKicker>
            <h2 className="stories-heading">
              Experiences shared <em>by our students</em>
            </h2>
          </div>
          <p className="stories-lead">
            Reflections from students and families guided through university selection, applications,
            and pre-departure preparation.
          </p>
        </div>

        <div className={`stories-board ${supporting.length === 0 ? "is-single" : ""}`}>
          {featured && (
            <figure className="story-featured" data-reveal="">
              <div className="story-featured-top">
                <span className="story-quote-mark" aria-hidden="true">
                  &ldquo;
                </span>
                <span className="story-featured-label">01 / Featured Story</span>
              </div>

              <blockquote className="story-featured-quote">{featured.quote}</blockquote>

              <figcaption className="story-featured-caption">
                <strong className="story-student-name">{featured.student}</strong>
                {featured.pathway && (
                  <span className="story-student-pathway">{featured.pathway}</span>
                )}
              </figcaption>
            </figure>
          )}

          {supporting.length > 0 && (
            <div className="stories-supporting" aria-label="Additional student reflections">
              {supporting.map((story, idx) => (
                <figure
                  key={story.id}
                  className="story-supporting-item"
                  data-reveal=""
                  data-reveal-delay={`${(idx + 1) * 70}ms`}
                >
                  <div className="story-item-head">
                    <span className="story-item-num">0{idx + 2}</span>
                  </div>

                  <blockquote className="story-supporting-quote">
                    &ldquo;{story.quote}&rdquo;
                  </blockquote>

                  <figcaption className="story-supporting-caption">
                    <strong className="story-student-name">{story.student}</strong>
                    {story.pathway && (
                      <span className="story-student-pathway">{story.pathway}</span>
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
