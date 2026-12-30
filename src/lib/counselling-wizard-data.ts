export type StreamId = "Science" | "Commerce" | "Arts";

export type StudyPreference = "Domestic" | "International";

export interface StreamOption {
  id: StreamId;
  label: string;
  tagline: string;
  examples: string;
}

export interface CourseOption {
  id: string;
  label: string;
  keywords: string[];
}

export interface InstitutionItem {
  id: string;
  name: string;
  country: string;
  city: string;
  popularCourses: string[];
  partnerStatus?: string;
}

export const STREAMS: StreamOption[] = [
  {
    id: "Science",
    label: "Science",
    tagline: "Engineering, Medicine, Computing & Applied Sciences",
    examples: "B.Tech, MBBS, CS/IT, Pharmacy, Architecture",
  },
  {
    id: "Commerce",
    label: "Commerce",
    tagline: "Business, Finance, Accounting & Analytics",
    examples: "B.Com, BBA, CA, ACCA, Economics, Finance",
  },
  {
    id: "Arts",
    label: "Arts",
    tagline: "Humanities, Law, Media, Design & Social Sciences",
    examples: "BA, Psychology, Law, Journalism, Design",
  },
];

export const COURSES_BY_STREAM: Record<StreamId, CourseOption[]> = {
  Science: [
    { id: "Engineering", label: "Engineering", keywords: ["engineering", "b.tech", "btech", "m.tech", "mtech", "mechanical", "civil engineering", "electrical engineering", "robotics", "mechatronics"] },
    { id: "Medical", label: "Medical", keywords: ["medical", "mbbs", "medicine", "clinical medicine", "ihsm", "surgery", "health sciences"] },
    { id: "Computer Science / IT", label: "Computer Science / IT", keywords: ["computer", "it", "information technology", "software", "data science", "artificial intelligence", "ai", "cybersecurity", "computing", "machine learning"] },
    { id: "Biotechnology", label: "Biotechnology", keywords: ["biotech", "biotechnology", "genetics", "microbiology", "life science"] },
    { id: "Pharmacy", label: "Pharmacy", keywords: ["pharmacy", "pharma", "b.pharm", "m.pharm", "pharmaceutical"] },
    { id: "Nursing", label: "Nursing", keywords: ["nursing", "bsc nursing", "b.sc nursing", "msc nursing", "m.sc nursing"] },
    { id: "Architecture", label: "Architecture", keywords: ["architecture", "b.arch", "barch", "m.arch", "urban design", "urban planning"] },
    { id: "Pure Sciences", label: "Pure Sciences", keywords: ["physics", "chemistry", "mathematics", "maths", "biology", "pure science", "natural science", "b.sc physics", "b.sc chemistry", "b.sc mathematics", "b.sc biology"] },
    { id: "Other", label: "Other", keywords: [] },
  ],
  Commerce: [
    { id: "B.Com", label: "B.Com", keywords: ["b.com", "bcom", "bachelor of commerce", "commerce"] },
    { id: "BBA", label: "BBA", keywords: ["bba", "bachelor of business administration", "business administration", "business management", "mba", "master of business administration"] },
    { id: "BMS", label: "BMS", keywords: ["bms", "bachelor of management studies", "management studies"] },
    { id: "CA", label: "CA", keywords: ["ca", "chartered accountant", "chartered accountancy", "taxation"] },
    { id: "ACCA", label: "ACCA", keywords: ["acca", "chartered certified", "audit", "accounting"] },
    { id: "Economics", label: "Economics", keywords: ["economics", "econ", "econometrics"] },
    { id: "Finance", label: "Finance", keywords: ["finance", "quantitative finance", "banking", "fintech", "investment"] },
    { id: "Accounting", label: "Accounting", keywords: ["accounting", "accountancy", "audit", "bookkeeping"] },
    { id: "Business Analytics", label: "Business Analytics", keywords: ["business analytics", "management analytics", "data analytics", "analytics", "data science"] },
    { id: "Other", label: "Other", keywords: [] },
  ],
  Arts: [
    { id: "BA", label: "BA", keywords: ["ba", "bachelor of arts", "humanities", "liberal arts"] },
    { id: "Psychology", label: "Psychology", keywords: ["psychology", "counselling psychology", "counseling psychology", "behavioral science", "behavioural science"] },
    { id: "Law", label: "Law", keywords: ["law", "llb", "llm", "legal studies", "jurisprudence"] },
    { id: "Journalism & Mass Communication", label: "Journalism & Mass Communication", keywords: ["journalism", "media", "mass communication", "global media", "broadcasting"] },
    { id: "Design", label: "Design", keywords: ["b.des", "bdes", "m.des", "graphic design", "fashion design", "ux design", "ui/ux", "interior design", "product design", "communication design", "industrial design", "visual design"] },
    { id: "Social Work", label: "Social Work", keywords: ["social work", "msw", "bsw", "public health", "community development"] },
    { id: "Political Science", label: "Political Science", keywords: ["political science", "politics", "governance", "public policy"] },
    { id: "International Relations", label: "International Relations", keywords: ["international relations", "diplomacy", "global studies"] },
    { id: "Literature", label: "Literature", keywords: ["literature", "english literature", "creative writing", "linguistics", "modern languages"] },
    { id: "Other", label: "Other", keywords: [] },
  ],
};

export const DOMESTIC_LOCATIONS = [
  "Gujarat",
  "Maharashtra",
  "Karnataka",
  "Delhi NCR",
  "Tamil Nadu",
  "Rajasthan",
  "Open to any state",
];

export const INTERNATIONAL_COUNTRIES = [
  "United Kingdom",
  "Canada",
  "United States",
  "Australia",
  "Open to any country",
];

export function matchesCourseKeywords(
  popularCourses: string[],
  stream: StreamId | "",
  course: string
): string[] {
  if (!stream || !course || course === "Other") {
    return popularCourses;
  }
  const streamCourses = COURSES_BY_STREAM[stream] || [];
  const meta = streamCourses.find((c) => c.id === course);
  const keywords = meta?.keywords?.length ? meta.keywords : [course.toLowerCase()];

  return popularCourses.filter((offered) => {
    const norm = offered.toLowerCase();
    return keywords.some((kw) => {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      // Always use word boundaries to prevent substring false positives
      // (e.g. "econ" in "second", "law" in "flaw", "ba" in "mba").
      return new RegExp(`\\b${escaped}\\b`, "i").test(norm);
    });
  });
}
