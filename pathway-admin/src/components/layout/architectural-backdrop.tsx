"use client"

import * as React from "react"

/**
 * Full-viewport warm modern architectural interior SVG environment:
 * cream/ivory plaster walls, warm walnut ceiling soffit slats, soft spotlight halos,
 * stone floor, and muted taupe architectural depth behind floating liquid glass.
 */
export function ArchitecturalBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#E8E0D5]"
    >
      <svg
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full scale-[1.01] blur-[0.6px]"
      >
        <defs>
          <linearGradient id="archWallLeft" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F1ECE4" />
            <stop offset="55%" stopColor="#E4D9CA" />
            <stop offset="100%" stopColor="#D4C7B5" />
          </linearGradient>
          <linearGradient id="archWallBack" x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#EAE0D1" />
            <stop offset="65%" stopColor="#D9CCBA" />
            <stop offset="100%" stopColor="#C8B9A6" />
          </linearGradient>
          <linearGradient id="archTaupeRight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8F8270" />
            <stop offset="45%" stopColor="#777168" />
            <stop offset="100%" stopColor="#524E47" />
          </linearGradient>
          <linearGradient id="archCeiling" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#6B472E" />
            <stop offset="50%" stopColor="#573924" />
            <stop offset="100%" stopColor="#422B1B" />
          </linearGradient>
          <linearGradient id="archFloor" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#D5C9B6" />
            <stop offset="55%" stopColor="#C7B9A7" />
            <stop offset="100%" stopColor="#B8A996" />
          </linearGradient>
          <radialGradient id="spotGlowLeft" cx="0.28" cy="0.06" r="0.42">
            <stop offset="0%" stopColor="#FFF7E6" stopOpacity="0.82" />
            <stop offset="48%" stopColor="#F7E8D0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#F1ECE4" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="spotGlowCenter" cx="0.62" cy="0.05" r="0.45">
            <stop offset="0%" stopColor="#FFF5DF" stopOpacity="0.72" />
            <stop offset="52%" stopColor="#EEDAC0" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#E8E0D5" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="soffitSlat" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#724D33" />
            <stop offset="100%" stopColor="#4A3120" />
          </linearGradient>
        </defs>

        {/* Main plaster back wall */}
        <rect x="0" y="0" width="1920" height="1080" fill="url(#archWallBack)" />

        {/* Left recessed gallery wall + framed minimal architectural niche */}
        <polygon points="0,0 430,90 430,870 0,975" fill="url(#archWallLeft)" />
        <rect
          x="16"
          y="168"
          width="176"
          height="268"
          rx="4"
          fill="#EBE2D5"
          stroke="#CBBBA7"
          strokeWidth="2"
          opacity="0.85"
        />

        {/* Lower left sculpted architectural ledge */}
        <polygon points="0,855 430,810 430,945 0,1080" fill="#DCD0BF" opacity="0.78" />

        {/* Right muted taupe monolithic side wall */}
        <polygon points="1450,92 1920,0 1920,1080 1450,920" fill="url(#archTaupeRight)" />
        <polygon points="1450,92 1468,96 1468,926 1450,920" fill="#5D564E" opacity="0.45" />

        {/* Warm walnut ceiling soffit slats perspective */}
        <polygon points="0,0 1920,0 1620,118 280,104" fill="url(#archCeiling)" />
        <g opacity="0.55">
          <polygon points="180,0 320,0 410,106 320,104" fill="url(#soffitSlat)" />
          <polygon points="460,0 600,0 640,109 550,108" fill="url(#soffitSlat)" />
          <polygon points="760,0 900,0 910,112 820,111" fill="url(#soffitSlat)" />
          <polygon points="1080,0 1220,0 1190,114 1100,113" fill="url(#soffitSlat)" />
          <polygon points="1400,0 1560,0 1450,116 1350,115" fill="url(#soffitSlat)" />
        </g>

        {/* Neutral stone floor */}
        <polygon points="280,860 1520,860 1920,1080 0,1080" fill="url(#archFloor)" />
        <line x1="280" y1="860" x2="1520" y2="860" stroke="#B4A490" strokeWidth="1.5" opacity="0.5" />

        {/* Architectural recessed spotlight halos */}
        <rect x="0" y="0" width="1920" height="720" fill="url(#spotGlowLeft)" />
        <rect x="0" y="0" width="1920" height="680" fill="url(#spotGlowCenter)" />

        {/* Subtle recessed ceiling pucks */}
        <ellipse cx="485" cy="54" rx="46" ry="8" fill="#FFF8EA" opacity="0.65" />
        <ellipse cx="1015" cy="60" rx="52" ry="8" fill="#FFF8EA" opacity="0.62" />
        <ellipse cx="1510" cy="48" rx="44" ry="8" fill="#FFF8EA" opacity="0.55" />
      </svg>

      {/* Light architectural veil for consistent champagne balance */}
      <div className="absolute inset-0 bg-[#EFEAE2]/10" />
    </div>
  )
}
