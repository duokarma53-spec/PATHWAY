"use client";

import { POLICY_VERSION } from "./policy-content";

export type OptionalCookieCategory = "analytics" | "marketing" | "preferences";

export interface CookiePreferences {
  essential: true;
  analytics: boolean;
  marketing: boolean;
  preferences: boolean;
  policyVersion: string;
  updatedAt: string;
}

const STORAGE_KEY = "pathway_cookie_preferences_v1";
const CONSENT_EVENT = "pathway:cookie-preferences-updated";
const OPEN_SETTINGS_EVENT = "pathway:open-cookie-settings";

export function readCookiePreferences(): CookiePreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
    if (typeof parsed.analytics !== "boolean") return null;
    return {
      essential: true,
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
      preferences: Boolean(parsed.preferences),
      policyVersion: parsed.policyVersion || POLICY_VERSION,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCookiePreferences(
  choices: Pick<CookiePreferences, "analytics" | "marketing" | "preferences">
): CookiePreferences {
  const record: CookiePreferences = {
    essential: true,
    analytics: Boolean(choices.analytics),
    marketing: Boolean(choices.marketing),
    preferences: Boolean(choices.preferences),
    policyVersion: POLICY_VERSION,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
      window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: record }));
    } catch {
      // Ignore storage errors
    }
  }
  return record;
}

export function canUseOptionalCategory(category: OptionalCookieCategory): boolean {
  const prefs = readCookiePreferences();
  return Boolean(prefs && prefs[category] === true);
}

export function openCookieSettingsPanel() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_SETTINGS_EVENT));
  }
}

export { CONSENT_EVENT, OPEN_SETTINGS_EVENT };
