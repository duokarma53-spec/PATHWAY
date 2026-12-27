import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ContactDock } from "@/components/layout/ContactDock";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PointerLitEffect } from "@/components/layout/PointerLitEffect";
import { CookiePreferencesBar } from "@/components/layout/CookiePreferencesBar";
import { StudentHelperWidget } from "@/components/ui/StudentHelperWidget";
import Script from "next/script";

const manrope = localFont({
  src: "./fonts/manrope.woff2",
  weight: "200 800",
  variable: "--font-manrope",
  display: "swap",
});

const marcellus = localFont({
  src: "./fonts/marcellus.woff2",
  weight: "400",
  variable: "--font-marcellus",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Pathway Education Consultancy, Dahod",
  description: "Admission and study abroad guidance in Dahod, Gujarat.",
  icons: {
    icon: [{ url: "/images/logo.png", type: "image/png" }],
    shortcut: "/images/logo.png",
    apple: "/images/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${manrope.variable} ${marcellus.variable}`}>
      <body>
        {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
          <Script
            src="https://challenges.cloudflare.com/turnstile/v0/api.js"
            strategy="afterInteractive"
          />
        )}
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
        <CookiePreferencesBar />
        <ContactDock />
        <StudentHelperWidget />
        <PointerLitEffect />
      </body>
    </html>
  );
}
