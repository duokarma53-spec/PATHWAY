import type { Metadata } from "next";
import React from "react";
import { UpdatesArchiveClient } from "./UpdatesArchiveClient";

export const metadata: Metadata = {
  title:
    "Latest Education Updates | JEE Main, NEET UG, CUET, UGC NET, IELTS & Admissions | Pathway",
  description:
    "Verified education updates, official exam announcements, admission deadlines, scholarships, and study abroad visa notifications curated for Indian students.",
  keywords: [
    "JEE Main updates",
    "JEE Advanced notification",
    "NEET UG latest news",
    "CUET UG PG updates",
    "UGC NET notification",
    "IELTS updates",
    "study abroad visa news",
    "scholarships India",
    "Pathway Education Consultancy Dahod",
  ],
};

export default function UpdatesPage() {
  return <UpdatesArchiveClient />;
}
