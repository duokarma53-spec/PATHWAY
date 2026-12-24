import type { NextConfig } from "next";

const isGithubActions = process.env.GITHUB_ACTIONS || false;

const nextConfig: NextConfig = {
  // Static export on GitHub Pages; full Next.js server runtime on Vercel
  // to enforce server-side API form security, rate limits, and CAPTCHA checks.
  ...(isGithubActions
    ? {
        output: "export",
        basePath: "/PATHWAY",
        images: { unoptimized: true },
      }
    : {
        images: { unoptimized: true },
      }),
};

export default nextConfig;
