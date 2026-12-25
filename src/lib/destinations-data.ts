export interface DestinationItem {
  num: string;
  name: string;
  image: string;
  imageAlt: string;
  text: string;
  coursesPlaceholder: string;
  intakesPlaceholder: string;
  featured?: boolean;
}

export const HOME_DESTINATIONS: DestinationItem[] = [
  {
    num: "01",
    name: "United Kingdom",
    image: "/images/dest-uk.webp",
    imageAlt: "Historic stone university quadrangle in the United Kingdom",
    text: "Degrees across England, Scotland, Wales and Northern Ireland. Check current post-study work rules against official guidance before applying.",
    coursesPlaceholder: "Undergraduate and postgraduate degrees shortlisted by academic fit and budget",
    intakesPlaceholder: "Timelines and post-study rules verified against official UK guidance",
    featured: true,
  },
  {
    num: "02",
    name: "Canada",
    image: "/images/dest-canada.webp",
    imageAlt: "Canadian university campus courtyard with stone buildings and autumn trees",
    text: "Universities and colleges across Canadian provinces, where early shortlisting helps plan around study-permit documentation.",
    coursesPlaceholder: "University degrees and college pathways aligned to your career goal",
    intakesPlaceholder: "Planned early around yearly study-permit caps and application windows",
  },
  {
    num: "03",
    name: "United States",
    image: "/images/dest-usa.webp",
    imageAlt: "American university campus walkway and brick academic buildings",
    text: "Wide selection of undergraduate and postgraduate degrees with flexible major structures and research pathways.",
    coursesPlaceholder: "Flexible undergraduate majors and specialized postgraduate programs",
    intakesPlaceholder: "Mapped to institutional admission deadlines and testing schedules",
  },
  {
    num: "04",
    name: "Australia",
    image: "/images/dest-australia.webp",
    imageAlt: "Australian university campus grounds under clear daylight",
    text: "Recognized universities across major Australian cities with structured entry criteria and clear documentation timelines.",
    coursesPlaceholder: "Courses matched across major cities with transparent entry requirements",
    intakesPlaceholder: "Intakes typically begin early and mid year depending on the university",
  },
];
