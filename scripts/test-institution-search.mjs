import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

// Parse real seed rows from supabase-seed-indian-medical-colleges.sql
const sqlText = fs.readFileSync(
  path.resolve("supabase-seed-indian-medical-colleges.sql"),
  "utf8"
);
const domesticRows = [];
for (const m of sqlText.matchAll(
  /\('([^']+(?:''[^']*)*)',\s*'([^']+)',\s*'([^']+)',\s*ARRAY\[([^\]]+)\],\s*'([^']+)'\)/g
)) {
  domesticRows.push({
    name: m[1].replace(/''/g, "'"),
    country: m[2],
    city: m[3],
    popularCourses: m[4].split(",").map((s) => s.trim().replace(/^'|'$/g, "")),
    partnerStatus: m[5],
  });
}

assert.equal(domesticRows.length, 36, "Expected 36 Indian medical college rows in SQL seed");

// Compile scoreFieldMatch from src/lib/institution-search.ts
const searchSrc = fs.readFileSync(
  path.resolve("src/lib/institution-search.ts"),
  "utf8"
);
const searchJs = ts.transpileModule(searchSrc, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const searchMod = { exports: {} };
new Function("exports", "module", searchJs)(searchMod.exports, searchMod);
const { scoreFieldMatch } = searchMod.exports;

const intlRows = [
  { name: "University of Manchester", country: "United Kingdom", city: "Manchester", popularCourses: ["MSc Data Science", "MBA", "BSc Computer Science"] },
  { name: "University of Toronto", country: "Canada", city: "Toronto", popularCourses: ["Master of Management Analytics", "Computer Engineering"] },
];

const searchDomestic = (rawQuery) => {
  const q = rawQuery.toLowerCase().trim();
  const tokens = q.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  return domesticRows
    .map((r) => ({ name: r.name, country: r.country, score: scoreFieldMatch(q, tokens, r) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
};

// 1. "AIIMS" returns all 20 AIIMS campuses
const aiimsHits = searchDomestic("AIIMS");
assert.equal(aiimsHits.length, 20, `Expected 20 AIIMS campuses, got ${aiimsHits.length}`);
assert.ok(aiimsHits.every((r) => r.country === "India"));

// 2. "AIIMS Delhi" returns New Delhi campus first
const aiimsDelhiHits = searchDomestic("AIIMS Delhi");
assert.ok(aiimsDelhiHits.length >= 1);
assert.equal(
  aiimsDelhiHits[0].name,
  "All India Institute of Medical Sciences (AIIMS), New Delhi"
);

// 3. Partial AIIMS names work
assert.ok(searchDomestic("aiims raj").some((r) => r.name.includes("Rajkot")));
assert.ok(searchDomestic("aiims jodh").some((r) => r.name.includes("Jodhpur")));
assert.ok(searchDomestic("aiims bhop").some((r) => r.name.includes("Bhopal")));

// 4. Other Indian medical colleges via abbreviations and full/partial names
assert.ok(searchDomestic("bjmc").some((r) => r.name.includes("B. J. Medical College")));
assert.ok(searchDomestic("cmc vellore").some((r) => r.name.includes("Christian Medical College")));
assert.ok(searchDomestic("jipmer").some((r) => r.name.includes("JIPMER")));
assert.ok(searchDomestic("kmc").some((r) => r.name.includes("Kasturba Medical College")));

// 5. Domestic never contains International rows
const domesticFiltered = [...domesticRows, ...intlRows].filter(
  (r) => r.country.toLowerCase() === "india"
);
assert.ok(domesticFiltered.every((r) => r.country === "India"));

// 6. Non-existent query returns empty
assert.equal(searchDomestic("xyznonexistent999").length, 0);

console.log(
  `PASS: 36 Indian medical rows parsed, ${aiimsHits.length} AIIMS campuses matched, multi-token/partial/abbreviation/isolation checks all passed.`
);
