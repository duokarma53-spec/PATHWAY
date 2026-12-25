"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { EditorialKicker } from "@/components/ui/EditorialPrimitives";

interface StoryItem {
  id: string;
  quote: string;
  student: string;
  pathway: string;
  isPlaceholder?: boolean;
}

const PLACEHOLDER_STORIES: StoryItem[] = [
  {
    id: "story-placeholder-1",
    quote:
      "[Placeholder: Add a verified student testimonial describing their one-to-one counselling and admission experience.]",
    student: "[Placeholder: Student Name]",
    pathway: "[Placeholder: Course · University · Destination Country · Intake]",
    isPlaceholder: true,
  },
  {
    id: "story-placeholder-2",
    quote:
      "[Placeholder: Add a second verified student story highlighting course shortlisting, documentation, or visa support.]",
    student: "[Placeholder: Student Name]",
    pathway: "[Placeholder: Course · University · Destination Country · Intake]",
    isPlaceholder: true,
  },
  {
    id: "story-placeholder-3",
    quote:
      "[Placeholder: Add a third verified parent or student reflection on pre-departure preparation and guidance.]",
    student: "[Placeholder: Student Name]",
    pathway: "[Placeholder: Course · University · Destination Country · Intake]",
    isPlaceholder: true,
  },
];

export function StudentStoriesSection() {
  const [stories, setStories] = useState<StoryItem[]>(PLACEHOLDER_STORIES);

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
          isPlaceholder: false,
        }));
        setStories(mapped);
      });
    return () => {
      active = false;
    };
  }, []);

  const featured = stories[0];
  const supporting = stories.slice(1);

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
            Verified reflections from students and families we have guided — replace placeholder
            entries below with your published testimonials at any time.
          </p>
        </div>

        <div className={`stories-board ${supporting.length === 0 ? "is-single" : ""}`}>
          {/* Prominent Featured Testimonial */}
          {featured && (
            <figure className="story-featured" data-reveal="">
              <div className="story-featured-top">
                <span className="story-quote-mark" aria-hidden="true">
                  &ldquo;
                </span>
                {featured.isPlaceholder ? (
                  <span className="story-placeholder-note">Placeholder — fill in real story</span>
                ) : (
                  <span className="story-featured-label">01 / Featured Story</span>
                )}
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

          {/* Supporting Editorial Entries */}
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
                    {story.isPlaceholder && (
                      <span className="story-placeholder-note">Placeholder — fill in real story</span>
                    )}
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
