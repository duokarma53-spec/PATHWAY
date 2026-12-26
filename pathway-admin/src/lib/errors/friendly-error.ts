const RAW_DB_PATTERNS: RegExp[] = [
  /column\s+[a-z0-9_."]+\s+does not exist/i,
  /relation\s+[a-z0-9_."]+\s+does not exist/i,
  /function\s+[a-z0-9_."()]+\s+does not exist/i,
  /violates\s+(row-level security|unique|foreign key|not-null|check)\s+constraint/i,
  /violates\s+row-level security\s+policy/i,
  /permission denied for\s+(table|schema|relation|function|sequence)/i,
  /invalid input syntax for type/i,
  /syntax error at or near/i,
  /null value in column/i,
  /duplicate key value violates/i,
  /\bpgrst\d+/i,
  /\bsqlstate\b/i,
  /\bpostgres(?:ql)?\b/i,
  /\bsupabase\b/i,
  /\bdatabase error\b/i,
  /\bschema\s+"?[a-z0-9_]+"?/i,
]

export function extractRawErrorText(err: unknown): string {
  if (!err) return ""
  if (typeof err === "string") return err
  if (err instanceof Error) return err.message || ""
  if (typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string") {
    return (err as { message: string }).message
  }
  return ""
}

/**
 * Converts low-level Postgres, PostgREST, Auth, or network error strings into
 * safe, user-friendly messages so internal database/schema details are never exposed.
 */
export function toFriendlyErrorMessage(
  err: unknown,
  fallback = "Unable to complete this request right now. Please try again."
): string {
  const raw = extractRawErrorText(err).trim()
  if (!raw) return fallback

  if (/(failed to fetch|networkerror|load failed|fetch failed|econnrefused|enotfound|etimedout|timeout)/i.test(raw)) {
    return "Unable to reach the server. Please check your internet connection and try again."
  }

  if (/(jwt expired|invalid jwt|refresh token|session.*expired|not authenticated|unauthorized)/i.test(raw)) {
    return "Your session has expired or needs verification. Please sign in again."
  }

  if (/(duplicate key|23505|unique constraint|already exists)/i.test(raw)) {
    return "A matching record already exists."
  }

  if (/(foreign key|23503|still referenced)/i.test(raw)) {
    return "This record is linked to other items and cannot be modified or removed right now."
  }

  if (/(not-null|23502|null value in column)/i.test(raw)) {
    return "Please complete all required fields before saving."
  }

  if (/(row-level security|permission denied|42501)/i.test(raw)) {
    return "You do not have permission to perform this action."
  }

  if (RAW_DB_PATTERNS.some((rx) => rx.test(raw))) {
    return fallback
  }

  return raw
}
