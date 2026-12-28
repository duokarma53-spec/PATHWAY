export interface DuplicateCandidate {
  id: string;
  fullName?: string | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  createdAt?: string | null;
  createdDate?: string | null;
}

export type DuplicateReason = "Same phone" | "Same email" | "Same name";

export interface DuplicateAnalysis {
  /** Every lead ID that shares phone, email, or name with at least one other lead */
  duplicateLeadIds: Set<string>;
  /** Exact reasons per lead ID */
  reasonsByLeadId: Map<string, DuplicateReason[]>;
  /** Grouping key per lead ID so duplicate rows sort side-by-side */
  groupKeyByLeadId: Map<string, string>;
}

export function normalizePhoneKey(raw?: string | null): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length < 7) return "";
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function normalizeEmailKey(raw?: string | null): string {
  const clean = String(raw || "").trim().toLowerCase();
  if (!clean || clean === "not specified" || !clean.includes("@")) return "";
  return clean;
}

export function normalizeNameKey(raw?: string | null): string {
  const clean = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (clean.length < 3 || clean === "prospective student" || clean === "new student") {
    return "";
  }
  return clean;
}

/**
 * Finds all leads sharing the same normalized phone (last 10 digits),
 * email address (case-insensitive), or full name (case-insensitive).
 */
export function detectDuplicateLeads(rows: DuplicateCandidate[]): DuplicateAnalysis {
  const byPhone = new Map<string, string[]>();
  const byEmail = new Map<string, string[]>();
  const byName = new Map<string, string[]>();

  const push = (map: Map<string, string[]>, key: string, id: string) => {
    if (!key) return;
    const list = map.get(key);
    if (list) list.push(id);
    else map.set(key, [id]);
  };

  for (const row of rows) {
    if (!row.id) continue;
    push(byPhone, normalizePhoneKey(row.phone), row.id);
    push(byEmail, normalizeEmailKey(row.email), row.id);
    push(byName, normalizeNameKey(row.fullName ?? row.name), row.id);
  }

  const duplicateLeadIds = new Set<string>();
  const reasonsByLeadId = new Map<string, DuplicateReason[]>();
  const groupKeyByLeadId = new Map<string, string>();

  const mark = (id: string, reason: DuplicateReason, groupKey: string) => {
    duplicateLeadIds.add(id);
    const existing = reasonsByLeadId.get(id) || [];
    if (!existing.includes(reason)) {
      existing.push(reason);
      reasonsByLeadId.set(id, existing);
    }
    if (!groupKeyByLeadId.has(id)) {
      groupKeyByLeadId.set(id, groupKey);
    }
  };

  for (const [key, ids] of byPhone.entries()) {
    if (ids.length > 1) {
      for (const id of ids) mark(id, "Same phone", `1-phone:${key}`);
    }
  }
  for (const [key, ids] of byEmail.entries()) {
    if (ids.length > 1) {
      for (const id of ids) mark(id, "Same email", `2-email:${key}`);
    }
  }
  for (const [key, ids] of byName.entries()) {
    if (ids.length > 1) {
      for (const id of ids) mark(id, "Same name", `3-name:${key}`);
    }
  }

  return { duplicateLeadIds, reasonsByLeadId, groupKeyByLeadId };
}
