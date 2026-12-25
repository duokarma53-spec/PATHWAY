import { createHash } from "node:crypto";
import {
  EDUCATION_CATEGORIES,
  type EducationCategory,
  type SourceType,
  type VerificationStatus,
} from "./constants.ts";

export { EDUCATION_CATEGORIES, type EducationCategory, type SourceType, type VerificationStatus };

export interface AggregatedNewsRecord {
  headline: string;
  description: string;
  category: EducationCategory;
  published_at: string;
  source_name: string;
  source_type: SourceType;
  article_url: string;
  url_hash: string;
  verification_status: VerificationStatus;
  is_featured: boolean;
  expires_at: string;
}

interface FeedSourceConfig {
  id: string;
  label: string;
  url: string;
  defaultCategory?: EducationCategory;
  trust: "official" | "mixed" | "publisher";
}

export const PERMITTED_FEEDS: FeedSourceConfig[] = [
  {
    id: "gov-uk-student-visa",
    label: "GOV.UK",
    url: "https://www.gov.uk/search/news-and-communications.atom?keywords=student+visa+graduate+route",
    defaultCategory: "Study Abroad",
    trust: "official",
  },
  {
    id: "ircc-canada-news",
    label: "IRCC Canada",
    url: "https://api.io.canada.ca/io-server/gc/news/en/v2?dept=departmentofcitizenshipandimmigration&sort=publishedDate&orderBy=desc&pick=12&format=atom",
    defaultCategory: "Study Abroad",
    trust: "official",
  },
  {
    id: "nta-official-sites",
    label: "Official Examination Authorities",
    url: "https://news.google.com/rss/search?q=(site:nta.ac.in+OR+site:jeemain.nta.nic.in+OR+site:neet.nta.nic.in+OR+site:cuet.nta.nic.in+OR+site:ugcnet.nta.ac.in+OR+site:jeeadv.ac.in+OR+site:ugc.gov.in)+when:45d&hl=en-IN&gl=IN&ceid=IN:en",
    trust: "mixed",
  },
  {
    id: "india-exams-rss",
    label: "Education Publishers (Exams)",
    url: "https://news.google.com/rss/search?q=(%22JEE+Main%22+OR+%22JEE+Advanced%22+OR+%22NEET+UG%22+OR+%22CUET+UG%22+OR+%22CUET+PG%22+OR+%22UGC+NET%22+OR+%22IELTS%22)+when:14d&hl=en-IN&gl=IN&ceid=IN:en",
    trust: "publisher",
  },
  {
    id: "abroad-admissions-scholarships",
    label: "Education Publishers (Study Abroad & Scholarships)",
    url: "https://news.google.com/rss/search?q=(%22study+abroad%22+OR+%22student+visa%22+OR+%22international+scholarship%22+OR+%22university+admissions%22)+India+when:14d&hl=en-IN&gl=IN&ceid=IN:en",
    trust: "publisher",
  },
  {
    id: "indian-express-education",
    label: "The Indian Express Education",
    url: "https://indianexpress.com/section/education/feed/",
    defaultCategory: "Important Education Notifications",
    trust: "publisher",
  },
];

const OFFICIAL_DOMAINS = [
  "nta.ac.in",
  "jeemain.nta.nic.in",
  "neet.nta.nic.in",
  "cuet.nta.nic.in",
  "exams.nta.ac.in",
  "ugcnet.nta.ac.in",
  "jeeadv.ac.in",
  "ugc.gov.in",
  "education.gov.in",
  "gov.uk",
  "www.gov.uk",
  "canada.ca",
  "www.canada.ca",
  "ielts.org",
  "www.ielts.org",
];

const EXCLUDED_NOISE_PATTERNS = [
  /\b(horoscope|astrology|box office|bollywood|cricket match|ipl auction|web series|Bigg Boss|weather forecast|recipe)\b/i,
];

const EDUCATION_RELEVANCE_REGEX =
  /\b(jee\s*main|jee\s*advanced|neet|cuet|ugc\s*net|ielts|nta|study\s*abroad|student\s*visa|graduate\s*route|study\s*permit|university|admission|admissions|scholarship|scholarships|fellowship|counselling|counseling|admit\s*card|exam|examination|merit\s*list|cutoff|cut-off|syllabus|registration)\b/i;

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  rsquo: "\u2019",
  lsquo: "\u2018",
  rdquo: "\u201D",
  ldquo: "\u201C",
  ndash: "\u2013",
  mdash: "\u2014",
  hellip: "\u2026",
  copy: "\u00A9",
  reg: "\u00AE",
  trade: "\u2122",
  bull: "\u2022",
  middot: "\u00B7",
  deg: "\u00B0",
  euro: "\u20AC",
  pound: "\u00A3",
  inr: "\u20B9",
};

function decodeXmlEntitiesOnce(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, num) => {
      const cp = Number(num);
      return Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : " ";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : " ";
    })
    .replace(/&([a-z]+);/gi, (match, name) => {
      const mapped = NAMED_HTML_ENTITIES[name.toLowerCase()];
      return mapped !== undefined ? mapped : match;
    })
    .replace(/\u00A0/g, " ");
}

function decodeXmlEntities(str: string): string {
  let prev = str;
  for (let i = 0; i < 3; i++) {
    const next = decodeXmlEntitiesOnce(prev);
    if (next === prev) break;
    prev = next;
  }
  return prev;
}

function stripHtml(raw: string): string {
  const pass1 = decodeXmlEntities(raw).replace(/<[^>]*>/g, " ");
  const pass2 = decodeXmlEntities(pass1).replace(/<[^>]*>/g, " ");
  return pass2.replace(/\s+/g, " ").trim();
}

function extractTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const m = block.match(re);
  return m ? m[1] : "";
}

function extractAtomLink(block: string): string {
  const alt = block.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i);
  if (alt) return decodeXmlEntities(alt[1]).trim();
  const href = block.match(/<link[^>]*href=["']([^"']+)["']/i);
  if (href) return decodeXmlEntities(href[1]).trim();
  return stripHtml(extractTag(block, "link"));
}

function extractSourceInfo(block: string): { name: string; url: string } {
  const m = block.match(/<source(?:\s+url=["']([^"']+)["'])?[^>]*>([\s\S]*?)<\/source>/i);
  if (!m) return { name: "", url: "" };
  return {
    url: m[1] ? decodeXmlEntities(m[1]).trim() : "",
    name: stripHtml(m[2] || ""),
  };
}

function isOfficialHost(urlStr: string): boolean {
  if (!urlStr) return false;
  try {
    const host = new URL(urlStr).hostname.toLowerCase();
    return OFFICIAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export function classifyCategory(
  headline: string,
  description: string,
  fallback: EducationCategory = "Important Education Notifications"
): EducationCategory {
  const text = `${headline} ${description}`.toLowerCase();

  if (/\bjee\s*advanced\b|\biit\s*jee\s*adv|\bjoint\s+entrance\s+examination[^a-z0-9]+advanced/.test(text))
    return "JEE Advanced";
  if (/\bjee\s*main\b|\bjeemain\b|\bjoint\s+entrance\s+examination[^a-z0-9]+main/.test(text))
    return "JEE Main";
  if (/\bneet\b|\bnational\s+eligibility\s+cum\s+entrance\s+test|\bmedical\s*entrance\b|\bmbbs\s*admission/.test(text))
    return "NEET UG";
  if (/\bcuet\b/.test(text)) return "CUET UG / PG";
  if (/\bugc\s*-?\s*net\b|\bcsir\s*-?\s*net\b/.test(text)) return "UGC NET";
  if (/\bielts\b/.test(text)) return "IELTS";
  if (/\bscholarship\b|\bscholarships\b|\bfellowship\b|\bstipend\b|\bgrant\b/.test(text))
    return "Scholarships";
  if (
    /\bstudy\s*abroad\b|\bstudent\s*visa\b|\bstudy\s*permit\b|\bgraduate\s*(visa|route)\b|\bircc\b|\bukvi\b|\boverseas\s*education\b/.test(
      text
    )
  ) {
    return "Study Abroad";
  }
  if (/\buniversity\b|\badmission\b|\badmissions\b|\bcounselling\b|\bcounseling\b/.test(text)) {
    return "University Admissions";
  }
  return fallback;
}

export function normalizeHeadlineTokens(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["the", "and", "for", "with", "from", "that"].includes(w));
}

export function isSimilarHeadline(a: string, b: string): boolean {
  const ta = new Set(normalizeHeadlineTokens(a));
  const tb = new Set(normalizeHeadlineTokens(b));
  if (ta.size === 0 || tb.size === 0) return false;
  let overlap = 0;
  for (const w of ta) if (tb.has(w)) overlap++;
  const union = ta.size + tb.size - overlap;
  return union > 0 && overlap / union >= 0.72;
}

function cleanHeadlineAndSource(rawTitle: string, fallbackSource: string): { headline: string; parsedSource: string } {
  // Google News appends " - Publisher Name" at the end
  const idx = rawTitle.lastIndexOf(" - ");
  if (idx > 20 && rawTitle.length - idx <= 60) {
    return {
      headline: rawTitle.slice(0, idx).trim(),
      parsedSource: rawTitle.slice(idx + 3).trim() || fallbackSource,
    };
  }
  return { headline: rawTitle.trim(), parsedSource: fallbackSource };
}

function computeExpiryIso(publishedAt: Date, category: EducationCategory): string {
  const days =
    category === "Study Abroad" || category === "Scholarships" || category === "University Admissions"
      ? 90
      : 60;
  return new Date(publishedAt.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

export function hashUrl(url: string, headline: string): string {
  try {
    const u = new URL(url);
    const canonical = `${u.hostname}${u.pathname}`.toLowerCase();
    // Google News URLs share the article path token
    const base = u.hostname.includes("news.google.com")
      ? `${u.pathname}:${headline.toLowerCase().slice(0, 60)}`
      : `${canonical}:${u.search}`;
    return createHash("sha256").update(base).digest("hex");
  } catch {
    return createHash("sha256").update(`${url}:${headline}`).digest("hex");
  }
}

export function parseFeedXml(xml: string, feed: FeedSourceConfig): AggregatedNewsRecord[] {
  const isAtom = /<feed[\s>]/i.test(xml) && /<entry[\s>]/i.test(xml);
  const blocks = xml.match(isAtom ? /<entry[\s>][\s\S]*?<\/entry>/gi : /<item[\s>][\s\S]*?<\/item>/gi) || [];

  const now = new Date();
  const maxAgeMs = 90 * 24 * 60 * 60 * 1000;
  const results: AggregatedNewsRecord[] = [];

  for (const block of blocks) {
    const rawTitle = stripHtml(extractTag(block, "title"));
    if (!rawTitle || rawTitle.length < 15) continue;

    const rawDesc = isAtom
      ? stripHtml(extractTag(block, "summary") || extractTag(block, "content"))
      : stripHtml(extractTag(block, "description"));

    const articleUrl = isAtom
      ? extractAtomLink(block)
      : stripHtml(extractTag(block, "link"));

    if (!articleUrl || !articleUrl.startsWith("http")) continue;

    const rawDate = isAtom
      ? stripHtml(extractTag(block, "updated") || extractTag(block, "published"))
      : stripHtml(extractTag(block, "pubDate") || extractTag(block, "dc:date"));

    const parsedDate = rawDate ? new Date(rawDate) : now;
    if (Number.isNaN(parsedDate.getTime())) continue;

    // Never emit future dates beyond +1 day or ancient items past expiry window
    const clampedPublished = parsedDate.getTime() > now.getTime() + 24 * 60 * 60 * 1000 ? now : parsedDate;
    if (now.getTime() - clampedPublished.getTime() > maxAgeMs) continue;

    const sourceTag = extractSourceInfo(block);
    const { headline, parsedSource } = cleanHeadlineAndSource(rawTitle, sourceTag.name || feed.label);

    const combinedText = `${headline} ${rawDesc}`;
    if (EXCLUDED_NOISE_PATTERNS.some((rx) => rx.test(combinedText))) continue;
    if (!EDUCATION_RELEVANCE_REGEX.test(combinedText)) continue;

    let cleanDesc = rawDesc
      .replace(new RegExp(`^${headline.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"), "")
      .trim();
    const normalizedDescCheck = cleanDesc
      .toLowerCase()
      .replace(/^untitled\s+/i, "")
      .replace(/\s+/g, " ")
      .trim();
    const normalizedSourceCheck = parsedSource.toLowerCase().trim();
    if (
      !cleanDesc ||
      cleanDesc.length < 20 ||
      normalizedDescCheck === normalizedSourceCheck ||
      normalizedDescCheck.startsWith(`${normalizedSourceCheck} `) && cleanDesc.length <= normalizedSourceCheck.length + 12
    ) {
      cleanDesc = `Official announcement from ${parsedSource}. Open the full update for dates, eligibility, and circular instructions.`;
    }
    if (cleanDesc.length > 260) {
      cleanDesc = `${cleanDesc.slice(0, 257).trimEnd()}...`;
    }

    const category = classifyCategory(headline, cleanDesc, feed.defaultCategory);

    // Trust enforcement:
    // ONLY official government/authority feeds/domains can be marked official & auto-approved.
    // All third-party publishers remain verification_status = 'pending' until an admin approves.
    const verifiedOfficial =
      feed.trust === "official" ||
      (feed.trust === "mixed" && (isOfficialHost(sourceTag.url) || isOfficialHost(articleUrl)));

    const sourceType: SourceType = verifiedOfficial ? "official" : "publisher";
    const verificationStatus: VerificationStatus = verifiedOfficial ? "approved" : "pending";

    results.push({
      headline,
      description: cleanDesc,
      category,
      published_at: clampedPublished.toISOString(),
      source_name: parsedSource,
      source_type: sourceType,
      article_url: articleUrl,
      url_hash: hashUrl(articleUrl, headline),
      verification_status: verificationStatus,
      is_featured: false,
      expires_at: computeExpiryIso(clampedPublished, category),
    });
  }

  return results;
}

export async function collectEducationFeeds(): Promise<{
  records: AggregatedNewsRecord[];
  feedsOk: number;
  feedsFailed: number;
  errors: string[];
}> {
  const collected: AggregatedNewsRecord[] = [];
  const errors: string[] = [];
  let feedsOk = 0;
  let feedsFailed = 0;

  const responses = await Promise.allSettled(
    PERMITTED_FEEDS.map(async (feed) => {
      const res = await fetch(feed.url, {
        headers: {
          "User-Agent": "PathwayEducationAggregator/1.0 (+https://pathwayeduconsultancy.com)",
          Accept: "application/atom+xml, application/rss+xml, application/xml, text/xml",
        },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        throw new Error(`${feed.id}: HTTP ${res.status}`);
      }
      const xml = await res.text();
      return parseFeedXml(xml, feed);
    })
  );

  responses.forEach((outcome, idx) => {
    const feed = PERMITTED_FEEDS[idx];
    if (outcome.status === "fulfilled") {
      feedsOk++;
      collected.push(...outcome.value);
    } else {
      feedsFailed++;
      errors.push(`${feed.id}: ${outcome.reason instanceof Error ? outcome.reason.message : "Failed"}`);
    }
  });

  // Sort newest first, official first before in-batch deduplication
  collected.sort((a, b) => {
    if (a.source_type === "official" && b.source_type !== "official") return -1;
    if (b.source_type === "official" && a.source_type !== "official") return 1;
    return new Date(b.published_at).getTime() - new Date(a.published_at).getTime();
  });

  const deduped: AggregatedNewsRecord[] = [];
  const seenHashes = new Set<string>();

  for (const item of collected) {
    if (seenHashes.has(item.url_hash)) continue;
    if (deduped.some((existing) => isSimilarHeadline(existing.headline, item.headline))) continue;
    seenHashes.add(item.url_hash);
    deduped.push(item);
  }

  return {
    records: deduped,
    feedsOk,
    feedsFailed,
    errors,
  };
}
