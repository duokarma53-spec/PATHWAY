export const EDUCATION_CATEGORIES = [
  "JEE Main",
  "JEE Advanced",
  "NEET UG",
  "CUET UG / PG",
  "UGC NET",
  "IELTS",
  "Study Abroad",
  "University Admissions",
  "Scholarships",
  "Important Education Notifications",
] as const;

export type EducationCategory = (typeof EDUCATION_CATEGORIES)[number];
export type SourceType = "official" | "publisher" | "manual" | "third_party";
export type VerificationStatus = "pending" | "approved" | "rejected";
