/**
 * Privacy-first analytics + consent storage.
 *
 * Design principles:
 *  - No cookies set by us for analytics. The script is Plausible's standalone
 *    build which uses no cookies and stores no IP addresses (rotated daily
 *    salted hash).
 *  - The script is only injected after the user explicitly opts in.
 *  - We honour Do-Not-Track (`navigator.doNotTrack`) and the Global Privacy
 *    Control (`navigator.globalPrivacyControl`) signals — when either is set,
 *    consent defaults to "necessary" and the analytics opt-in is hidden.
 *  - The consent choice is persisted in `localStorage`, not a cookie, with a
 *    12-month expiry stamp.
 */

export type ConsentChoice = "necessary" | "analytics";

export interface ConsentRecord {
  choice: ConsentChoice;
  /** ISO timestamp when the choice was made. */
  decidedAt: string;
  /** ISO timestamp after which we should re-prompt. */
  expiresAt: string;
}

const STORAGE_KEY = "ap_consent";
const TWELVE_MONTHS_MS = 365 * 24 * 60 * 60 * 1000;

const PLAUSIBLE_DOMAIN =
  import.meta.env.VITE_PLAUSIBLE_DOMAIN ?? "anti-platform.dev";
/**
 * `manual` variant — Plausible will not auto-track the initial pageview;
 * we call `track("pageview")` ourselves on every wouter route change so
 * SPA navigations are captured. `outbound-links` adds outbound-click events.
 */
const PLAUSIBLE_SCRIPT_URL =
  import.meta.env.VITE_PLAUSIBLE_SCRIPT_URL ??
  "https://plausible.io/js/script.manual.outbound-links.js";
const SCRIPT_ID = "ap-analytics-script";

declare global {
  interface Navigator {
    /** Non-standard Brave/Firefox; truthy when the user enabled GPC. */
    globalPrivacyControl?: boolean;
  }
  interface Window {
    /** Legacy Safari/IE exposed DNT here instead of on navigator. */
    doNotTrack?: string;
    plausible?: (
      eventName: string,
      options?: { props?: Record<string, string | number | boolean> },
    ) => void;
  }
}

/** True if the browser has signalled "do not track me" via DNT or GPC. */
export function hasTrackingOptOutSignal(): boolean {
  if (typeof navigator === "undefined") return false;
  const dnt =
    navigator.doNotTrack === "1" ||
    (typeof window !== "undefined" && window.doNotTrack === "1");
  return Boolean(dnt || navigator.globalPrivacyControl);
}

export function readConsent(): ConsentRecord | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConsentRecord;
    if (
      !parsed ||
      (parsed.choice !== "necessary" && parsed.choice !== "analytics")
    )
      return null;
    if (new Date(parsed.expiresAt).getTime() < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeConsent(choice: ConsentChoice): ConsentRecord {
  const now = Date.now();
  const record: ConsentRecord = {
    choice,
    decidedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + TWELVE_MONTHS_MS).toISOString(),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    /* Storage may be disabled (private mode); fall through. */
  }
  return record;
}

export function clearConsent() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* noop */
  }
  removeAnalyticsScript();
}

function removeAnalyticsScript() {
  if (typeof document === "undefined") return;
  document.getElementById(SCRIPT_ID)?.remove();
}

/**
 * Inject Plausible's standalone analytics script. Idempotent — re-calling is a
 * no-op. Called from the ConsentBanner after the user opts in, AND on initial
 * mount if a previous opt-in is still valid.
 */
export function loadAnalytics() {
  if (typeof document === "undefined") return;
  if (hasTrackingOptOutSignal()) return;
  if (document.getElementById(SCRIPT_ID)) return;
  const s = document.createElement("script");
  s.id = SCRIPT_ID;
  s.defer = true;
  s.dataset.domain = PLAUSIBLE_DOMAIN;
  s.src = PLAUSIBLE_SCRIPT_URL;
  document.head.appendChild(s);
}

/**
 * Public event helper. Safe to call before the analytics script has loaded —
 * if the script isn't there (no consent / DNT), we silently drop the event.
 */
export function track(
  eventName: string,
  props?: Record<string, string | number | boolean>,
) {
  if (typeof window === "undefined") return;
  if (typeof window.plausible === "function") {
    window.plausible(eventName, props ? { props } : undefined);
  }
}

/**
 * SPA pageview tracker. Fires a Plausible "pageview" event for the current
 * URL — call on every wouter location change. No-op until analytics has been
 * consented to and the script has loaded.
 */
export function trackPageview() {
  track("pageview");
}
