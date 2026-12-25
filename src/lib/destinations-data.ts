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
    coursesPlaceholder:
      "[Placeholder: Add popular UK courses — e.g., Business, Engineering, Healthcare, Computing]",
    intakesPlaceholder: "[Placeholder: Add verified UK intake months & deadlines]",
    featured: true,
  },
  {
    num: "02",
    name: "Canada",
    image: "/images/dest-canada.webp",
    imageAlt: "Canadian university campus courtyard with stone buildings and autumn trees",
    text: "Universities and colleges across Canadian provinces, where early shortlisting helps plan around study-permit documentation.",
    coursesPlaceholder: "[Placeholder: Add popular Canada courses & diploma pathways]",
    intakesPlaceholder: "[Placeholder: Add verified Canada intake months & deadlines]",
  },
  {
    num: "03",
    name: "United States",
    image: "/images/dest-usa.webp",
    imageAlt: "American university campus walkway and brick academic buildings",
    text: "Wide selection of undergraduate and postgraduate degrees with flexible major structures and research pathways.",
    coursesPlaceholder: "[Placeholder: Add popular US majors & STEM / business programs]",
    intakesPlaceholder: "[Placeholder: Add verified US intake months & deadlines]",
  },
  {
    num: "04",
    name: "Australia",
    image: "/images/dest-australia.webp",
    imageAlt: "Australian university campus grounds under clear daylight",
    text: "Recognized universities across major Australian cities with structured entry criteria and clear documentation timelines.",
    coursesPlaceholder: "[Placeholder: Add popular Australia courses & allied health fields]",
    intakesPlaceholder: "[Placeholder: Add verified Australia intake months & deadlines]",
  },
];
