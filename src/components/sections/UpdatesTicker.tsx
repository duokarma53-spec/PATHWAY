"use client";

import React from "react";
import Link from "next/link";
import { useEducationUpdates } from "@/lib/education-updates";

export function UpdatesTicker() {
  const { items } = useEducationUpdates();

  if (items.length === 0) return null;

  const tickerItems = items.slice(0, 8);

  return (
    <div className="ticker" aria-label="Latest education updates ticker">
      <b style={{ background: "var(--pathway-green)", color: "#fff" }}>Latest updates</b>
      <div className="run">
        {tickerItems.map((item) => (
          <Link key={`a-${item.id}`} href="/updates">
            {item.headline}
          </Link>
        ))}
        {tickerItems.map((item) => (
          <Link key={`b-${item.id}`} href="/updates" tabIndex={-1} aria-hidden="true">
            {item.headline}
          </Link>
        ))}
      </div>
    </div>
  );
}
