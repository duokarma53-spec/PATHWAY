export const POLICY_VERSION = "2026.1";
export const POLICY_LAST_UPDATED = "25 December 2026";

export const CONSENT_TEXT_ENQUIRY =
  "I agree to Pathway Education Consultancy collecting and processing the information I provide for the purpose of responding to my enquiry and providing the requested consultancy services. I have read the Privacy Policy.";

export const GUARDIAN_CONSENT_TEXT =
  "I confirm I am the parent or legal guardian of the student named above, and I give my verifiable consent for Pathway Education Consultancy to contact us regarding educational counselling. I understand our counsellor will verify this consent directly before opening an application.";

export const MARKETING_CONSENT_TEXT =
  "Optional: I would also like to receive exam date reminders, scholarship alerts, and seminar updates via WhatsApp or email.";

export const POLICY_SECTIONS = [
  {
    id: "overview",
    title: "1. About This Policy & Scope",
    paragraphs: [
      "Pathway Education Consultancy (1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat, India) operates this public website to provide educational information, exam updates, study abroad overviews, and student enquiry channels.",
      "This policy explains what personal data we collect through this website, why we collect it, how it is protected, and how students, parents, or guardians can exercise their rights. It is structured to align with applicable Indian data protection law, including India's Digital Personal Data Protection Act, 2023 (DPDP Act) and Digital Personal Data Protection Rules, 2025, taking account of their phased commencement.",
    ],
  },
  {
    id: "collected",
    title: "2. Information We Collect (Data Minimization)",
    paragraphs: [
      "When you submit an enquiry on our public website, we collect only the minimum information required to respond to your request: full name, contact number, optional email address, interested service or study pathway, short enquiry message, and your consent and age declarations.",
      "We do not collect passports, Aadhaar/identity numbers, academic marksheets, financial statements, or uploaded personal documents on the public website. Any academic document verification needed later for university admissions happens offline or through separate authorized counselling processes.",
    ],
  },
  {
    id: "purpose",
    title: "3. Purpose & Lawful Basis of Processing",
    paragraphs: [
      "Your enquiry details are processed strictly for: (a) responding to your consultation request and scheduling counselling sessions, (b) providing requested guidance on university selection, domestic or overseas admissions, and visa checklists, and (c) processing privacy/data rights requests you submit.",
      "Promotional communications (such as exam alerts or event announcements) are optional and strictly separated from ordinary enquiry submission.",
    ],
  },
  {
    id: "access-sharing",
    title: "4. Who Can Access Your Data & Third-Party Service Providers",
    paragraphs: [
      "Enquiry submissions are accessible only to authorized counsellors and owners at Pathway Education Consultancy in Dahod via authenticated, role-restricted internal tools.",
      "We do not sell or rent student personal data. To operate the website securely, limited technical infrastructure is processed by vetted providers acting as service processors: Vercel (website hosting and server API security controls), Supabase (encrypted PostgreSQL database storage), and, when enabled, Cloudflare Turnstile (bot and spam verification).",
    ],
  },
  {
    id: "children",
    title: "5. Children & Students Under 18 Years of Age",
    paragraphs: [
      "Many prospective students visiting our website are under 18 years of age. Under Indian data protection requirements, personal data of children requires verifiable parental or legal guardian consent.",
      "If you indicate that the student is under 18, our form requires parent or legal guardian details and explicit guardian consent before submission. Our counsellors will also verify parental/guardian involvement directly during the first call or office visit before proceeding with counselling or admissions work. We do not knowingly track minors for behavioural advertising.",
    ],
  },
  {
    id: "retention",
    title: "6. Data Retention & Deletion",
    paragraphs: [
      "We do not retain public website enquiry records indefinitely. Unconverted website enquiry records are scheduled for automatic review and deletion after 180 days unless an active counselling engagement requires retention or an applicable legal obligation applies.",
      "Technical rate-limit counters use one-way cryptographic hashes (no plaintext IP addresses are saved) and expire automatically within 24 hours. Consent audit records and resolved privacy request logs are retained only as long as reasonably necessary to demonstrate compliance.",
    ],
  },
  {
    id: "security",
    title: "7. Security Safeguards",
    paragraphs: [
      "We protect data using HTTPS/TLS transport encryption, strict Content Security Policy headers, server-side input validation and sanitization, anti-bot verification, submission rate limiting, database Row Level Security (RLS) blocking public table reads, and restricted owner authentication in the administrative workspace.",
    ],
  },
  {
    id: "cookies",
    title: "8. Cookies & Browser Storage",
    paragraphs: [
      "We separate browser storage into four categories: Essential (required for security challenges and saving your cookie preferences), Preferences (remembers your preferred display/update sorting settings), Analytics (optional site performance insights—disabled unless you opt in), and Marketing (optional outreach measurement—disabled unless you opt in).",
      "Specifically, our website uses `pathway_cookie_preferences_v1` in browser localStorage to store your chosen consent settings cleanly without invasive browser fingerprinting, and `pathway_education_updates_cache_v1` solely to keep public official exam notices readable if your network temporarily drops.",
    ],
  },
  {
    id: "rights",
    title: "9. Your Rights & Consent Withdrawal",
    paragraphs: [
      "You may at any time request: (a) confirmation and access to personal data you submitted, (b) correction or updating of inaccurate contact details, (c) erasure/deletion of your enquiry data, (d) withdrawal of previously given consent, or (e) unsubscribing from optional communications.",
      "Withdrawing consent stops further counselling follow-ups without affecting the lawfulness of prior communication already provided upon your earlier request.",
    ],
  },
  {
    id: "grievance",
    title: "10. Privacy & Grievance Contact",
    paragraphs: [
      "For any privacy enquiry, consent withdrawal, correction/deletion request, or grievance, contact our Privacy & Grievance Desk at Pathway Education Consultancy, 1st Floor, Yusuf Corner, Godi Road, Dahod 389151, Gujarat, email pathwayeduconsultancy53@gmail.com, or call +91 75062 84722 / +91 94091 61562.",
      "You can also submit an instant tracked request directly using the Data & Privacy Rights Request form below.",
    ],
  },
];
