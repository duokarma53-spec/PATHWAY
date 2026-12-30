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
    { id: "Engineering", label: "Engineering", keywords: ["engineering", "b.tech", "btech", "mechanical", "civil", "electrical", "robotics", "mechatronics"] },
    { id: "Medical", label: "Medical", keywords: ["medical", "mbbs", "medicine", "clinical", "ihsm", "surgery", "health"] },
    { id: "Computer Science / IT", label: "Computer Science / IT", keywords: ["computer", "it", "software", "data science", "artificial intelligence", "ai", "cybersecurity", "computing", "machine learning"] },
    { id: "Biotechnology", label: "Biotechnology", keywords: ["biotech", "biotechnology", "genetics", "microbiology", "life science"] },
    { id: "Pharmacy", label: "Pharmacy", keywords: ["pharmacy", "pharma", "b.pharm", "m.pharm", "pharmaceutical"] },
    { id: "Nursing", label: "Nursing", keywords: ["nursing", "bsc nursing", "healthcare"] },
    { id: "Architecture", label: "Architecture", keywords: ["architecture", "b.arch", "urban design", "planning"] },
    { id: "Pure Sciences", label: "Pure Sciences", keywords: ["physics", "chemistry", "mathematics", "maths", "biology", "science", "bsc"] },
    { id: "Other", label: "Other", keywords: [] },
  ],
  Commerce: [
    { id: "B.Com", label: "B.Com", keywords: ["b.com", "bcom", "commerce"] },
    { id: "BBA", label: "BBA", keywords: ["bba", "business administration", "business", "management", "mba"] },
    { id: "BMS", label: "BMS", keywords: ["bms", "management studies", "management"] },
    { id: "CA", label: "CA", keywords: ["ca", "chartered accountant", "accounting", "taxation"] },
    { id: "ACCA", label: "ACCA", keywords: ["acca", "accounting", "audit", "finance"] },
    { id: "Economics", label: "Economics", keywords: ["economics", "econ", "econometrics"] },
    { id: "Finance", label: "Finance", keywords: ["finance", "quantitative finance", "banking", "fintech", "investment"] },
    { id: "Accounting", label: "Accounting", keywords: ["accounting", "accountancy", "audit", "bookkeeping"] },
    { id: "Business Analytics", label: "Business Analytics", keywords: ["analytics", "business analytics", "management analytics", "data science"] },
    { id: "Other", label: "Other", keywords: [] },
  ],
  Arts: [
    { id: "BA", label: "BA", keywords: ["ba", "bachelor of arts", "humanities", "liberal arts"] },
    { id: "Psychology", label: "Psychology", keywords: ["psychology", "counselling", "behavioral", "behavioural"] },
    { id: "Law", label: "Law", keywords: ["law", "llb", "llm", "legal"] },
    { id: "Journalism & Mass Communication", label: "Journalism & Mass Communication", keywords: ["journalism", "media", "mass communication", "communication", "global media"] },
    { id: "Design", label: "Design", keywords: ["design", "graphic", "fashion", "ux", "interior", "product design"] },
    { id: "Social Work", label: "Social Work", keywords: ["social work", "msw", "bsw", "public health", "community"] },
    { id: "Political Science", label: "Political Science", keywords: ["political science", "politics", "governance", "public policy"] },
    { id: "International Relations", label: "International Relations", keywords: ["international relations", "diplomacy", "global studies"] },
    { id: "Literature", label: "Literature", keywords: ["literature", "english", "languages", "writing"] },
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
      if (kw.length <= 3) {
        // Word-boundary match for short tokens like "ai", "ca", "ba", "it"
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`\\b${escaped}\\b`, "i").test(norm);
      }
      return norm.includes(kw);
    });
  });
}
