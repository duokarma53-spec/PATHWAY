export interface UniversityIdentity {
  id?: string;
  name: string;
  country?: string | null;
  city?: string | null;
}

/**
 * Normalizes an institution field by trimming outer whitespace,
 * collapsing repeated internal spaces, and lowercasing.
 */
export function normalizeInstitutionPart(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/**
 * Builds the canonical uniqueness key matching the PostgreSQL unique index:
 * (normalized name, normalized country, normalized city).
 * Different cities/campuses or countries produce distinct keys.
 */
export function institutionUniqueKey(
  name: string,
  country?: string | null,
  city?: string | null
): string {
  return [
    normalizeInstitutionPart(name),
    normalizeInstitutionPart(country),
    normalizeInstitutionPart(city),
  ].join("|");
}

/**
 * Finds an existing duplicate record matching normalized (name, country, city),
 * optionally excluding the record currently being edited (`excludeId`).
 */
export function findDuplicateUniversity<T extends UniversityIdentity>(
  records: T[],
  candidate: UniversityIdentity,
  excludeId?: string
): T | null {
  const targetKey = institutionUniqueKey(
    candidate.name,
    candidate.country,
    candidate.city
  );
  if (!normalizeInstitutionPart(candidate.name)) return null;

  for (const row of records) {
    if (excludeId && row.id === excludeId) continue;
    if (institutionUniqueKey(row.name, row.country, row.city) === targetKey) {
      return row;
    }
  }
  return null;
}
