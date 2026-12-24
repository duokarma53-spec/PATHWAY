"use client";

import React, { useEffect, useState } from "react";
import { Quote } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface StoryCard {
  id: string;
  quote: string;
  student: string;
  pathway: string;
  isPlaceholder?: boolean;
}

const PLACEHOLDER_STORIES: StoryCard[] = [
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
  const [stories, setStories] = useState<StoryCard[]>(PLACEHOLDER_STORIES);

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
        const mapped: StoryCard[] = data.map((row) => ({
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

  return (
    <section id="stories" className="band-mist stories-section">
      <div className="split stories-header" data-reveal="">
        <div>
          <span className="updates-kicker">Student Stories</span>
          <h2>Experiences shared by our students</h2>
        </div>
        <p className="lead">
          Verified reflections from students and families we have guided — replace placeholder cards
          below with your published testimonials at any time.
        </p>
      </div>

      <div className="stories-grid">
        {stories.map((story) => (
          <article key={story.id} className="story-card lit" data-reveal="">
            <div className="story-card-top">
              <span className="story-quote-icon" aria-hidden="true">
                <Quote size={18} strokeWidth={1.7} />
              </span>
              {story.isPlaceholder && (
                <span className="placeholder-tag">Placeholder — fill in real story</span>
              )}
            </div>
            <blockquote className="story-quote">&ldquo;{story.quote}&rdquo;</blockquote>
            <footer className="story-meta">
              <strong>{story.student}</strong>
              <span>{story.pathway}</span>
            </footer>
          </article>
        ))}
      </div>
    </section>
  );
}
