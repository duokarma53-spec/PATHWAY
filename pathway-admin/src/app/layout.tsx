import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  weight: ["500", "600", "700", "800"],
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Pathway | Admin CRM",
  description: "Internal Operations and CRM platform for Pathway Education Consultancy.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Pathway CRM",
    startupImage: "/icons/icon-512.png",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icons/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", type: "image/png", sizes: "180x180" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#FAF8F5",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" style={{ colorScheme: "light" }} suppressHydrationWarning>
      <head>
        {/* Explicit head tags so Next.js 15 streaming metadata never moves manifest into <body> */}
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="Pathway CRM" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){window.__pathwayDeferredPrompt=null;window.__pathwayAppInstalled=false;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__pathwayDeferredPrompt=e;window.dispatchEvent(new Event('pathway:installprompt'));});window.addEventListener('appinstalled',function(){window.__pathwayDeferredPrompt=null;window.__pathwayAppInstalled=true;window.dispatchEvent(new Event('pathway:appinstalled'));});})();`,
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${manrope.variable} ${inter.variable} antialiased bg-[var(--ds-bg)] text-[var(--ds-text)] tabular-nums selection:bg-[var(--ds-accent-subtle)] selection:text-[var(--ds-text)]`}
        suppressHydrationWarning
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
