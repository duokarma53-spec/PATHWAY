import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const sourcePath = path.resolve("src/lib/counselling-wizard-data.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const transpiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;

const mod = { exports: {} };
new Function("exports", "module", transpiled)(mod.exports, mod);
const { matchesCourseKeywords } = mod.exports;

const testCases = [
  // ── SCIENCE (Positive) ──
  { stream: "Science", course: "Engineering", offered: "Computer Engineering", shouldMatch: true },
  { stream: "Science", course: "Engineering", offered: "Master of Engineering (Robotics)", shouldMatch: true },
  { stream: "Science", course: "Medical", offered: "MBBS (IHSM)", shouldMatch: true },
  { stream: "Science", course: "Computer Science / IT", offered: "MSc Data Science", shouldMatch: true },
  { stream: "Science", course: "Computer Science / IT", offered: "BSc Computer Science", shouldMatch: true },
  { stream: "Science", course: "Computer Science / IT", offered: "MSc Artificial Intelligence", shouldMatch: true },
  { stream: "Science", course: "Computer Science / IT", offered: "Master of IT", shouldMatch: true },
  { stream: "Science", course: "Nursing", offered: "BSc Nursing", shouldMatch: true },
  { stream: "Science", course: "Architecture", offered: "B.Arch Urban Design", shouldMatch: true },
  { stream: "Science", course: "Pure Sciences", offered: "BSc Physics", shouldMatch: true },
  { stream: "Science", course: "Pure Sciences", offered: "MSc Chemistry", shouldMatch: true },

  // ── SCIENCE (Negative) ──
  { stream: "Science", course: "Pure Sciences", offered: "MSc Data Science", shouldMatch: false },
  { stream: "Science", course: "Pure Sciences", offered: "BSc Computer Science", shouldMatch: false },
  { stream: "Science", course: "Pure Sciences", offered: "BSc Nursing", shouldMatch: false },
  { stream: "Science", course: "Pure Sciences", offered: "BA Political Science", shouldMatch: false },
  { stream: "Science", course: "Medical", offered: "Public Health Policy", shouldMatch: false },
  { stream: "Science", course: "Nursing", offered: "MSc Healthcare Management", shouldMatch: false },
  { stream: "Science", course: "Architecture", offered: "MSc Financial Planning", shouldMatch: false },

  // ── COMMERCE (Positive) ──
  { stream: "Commerce", course: "BBA", offered: "BBA", shouldMatch: true },
  { stream: "Commerce", course: "BBA", offered: "MBA", shouldMatch: true },
  { stream: "Commerce", course: "BBA", offered: "BSc Business Management", shouldMatch: true },
  { stream: "Commerce", course: "BMS", offered: "Bachelor of Management Studies", shouldMatch: true },
  { stream: "Commerce", course: "Finance", offered: "MS Quantitative Finance", shouldMatch: true },
  { stream: "Commerce", course: "Economics", offered: "MA Economics", shouldMatch: true },
  { stream: "Commerce", course: "Business Analytics", offered: "Master of Management Analytics", shouldMatch: true },
  { stream: "Commerce", course: "Business Analytics", offered: "MSc Data Science", shouldMatch: true },
  { stream: "Commerce", course: "ACCA", offered: "ACCA & Audit", shouldMatch: true },

  // ── COMMERCE (Negative — incl. BBA false positive fix) ──
  { stream: "Commerce", course: "BBA", offered: "Master of Management Analytics", shouldMatch: false },
  { stream: "Commerce", course: "BMS", offered: "Master of Management Analytics", shouldMatch: false },
  { stream: "Commerce", course: "ACCA", offered: "MS Quantitative Finance", shouldMatch: false },
  { stream: "Commerce", course: "CA", offered: "MSc Quantitative Finance", shouldMatch: false },
  { stream: "Commerce", course: "Economics", offered: "Second Language Studies", shouldMatch: false },

  // ── ARTS (Positive) ──
  { stream: "Arts", course: "BA", offered: "BA Humanities", shouldMatch: true },
  { stream: "Arts", course: "Journalism & Mass Communication", offered: "MA Global Media", shouldMatch: true },
  { stream: "Arts", course: "Law", offered: "LLB (Hons)", shouldMatch: true },
  { stream: "Arts", course: "Design", offered: "B.Des Graphic Design", shouldMatch: true },
  { stream: "Arts", course: "Social Work", offered: "MSW Social Work", shouldMatch: true },
  { stream: "Arts", course: "Literature", offered: "MA English Literature", shouldMatch: true },

  // ── ARTS (Negative) ──
  { stream: "Arts", course: "BA", offered: "MBA", shouldMatch: false },
  { stream: "Arts", course: "BA", offered: "BBA", shouldMatch: false },
  { stream: "Arts", course: "Design", offered: "M.Arch Urban Design", shouldMatch: false },
  { stream: "Arts", course: "Literature", offered: "English Language Proficiency", shouldMatch: false },
  { stream: "Arts", course: "Social Work", offered: "Community College Diploma", shouldMatch: false },
  { stream: "Arts", course: "Law", offered: "Master of Engineering (Robotics)", shouldMatch: false },
];

for (const tc of testCases) {
  const result = matchesCourseKeywords([tc.offered], tc.stream, tc.course);
  const matched = result.length > 0;
  assert.equal(
    matched,
    tc.shouldMatch,
    `Expected ${tc.stream} -> ${tc.course} vs "${tc.offered}" to be ${tc.shouldMatch}, got ${matched}`
  );
}

// Verify seed university matching matrix
const seedUnis = [
  { name: "University of Manchester", popularCourses: ["MSc Data Science", "MBA", "BSc Computer Science"] },
  { name: "University of Leeds", popularCourses: ["MA Global Media", "MSc Artificial Intelligence"] },
  { name: "University of Toronto", popularCourses: ["Master of Management Analytics", "Computer Engineering"] },
  { name: "Columbia University", popularCourses: ["MS Quantitative Finance", "MA Economics"] },
  { name: "University of Melbourne", popularCourses: ["Master of Engineering (Robotics)", "Master of IT"] },
];

const bbaSeedHits = seedUnis
  .filter((u) => matchesCourseKeywords(u.popularCourses, "Commerce", "BBA").length > 0)
  .map((u) => u.name);
assert.deepEqual(bbaSeedHits, ["University of Manchester"]);

const analyticsSeedHits = seedUnis
  .filter((u) => matchesCourseKeywords(u.popularCourses, "Commerce", "Business Analytics").length > 0)
  .map((u) => u.name);
assert.deepEqual(analyticsSeedHits, ["University of Manchester", "University of Toronto"]);

const pureSciSeedHits = seedUnis
  .filter((u) => matchesCourseKeywords(u.popularCourses, "Science", "Pure Sciences").length > 0)
  .map((u) => u.name);
assert.deepEqual(pureSciSeedHits, []);

console.log(`PASS: ${testCases.length} positive/negative assertions + 3 seed-matrix checks passed.`);
