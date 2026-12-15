/**
 * Signup attribution, per the Meta tracking brief (2026-11-12). Ad links
 * carry UTM params, e.g. /auctions/<id>?utm_source=meta&utm_medium=paid&
 * utm_campaign=tyranitar. On the first tagged landing we keep them in
 * localStorage (first touch wins), and the signup sends them to the API,
 * which saves them on the account (`users.signup_attribution`).
 *
 * Never throws: storage can be blocked, and attribution must never get in the
 * way of signing up.
 */

const STORAGE_KEY = 'ciq_attribution';
// Same key as before `login` existed: an older value (a timestamp) still
// reads as a signup.
const PENDING_GOOGLE_AUTH_KEY = 'ciq_pending_signup';

const PARAM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
] as const;

/** The API keeps only these keys (users/signup-attribution.ts). */
const STORED_KEYS = [...PARAM_KEYS, 'landing_path', 'captured_at'] as const;
const MAX_VALUE_LENGTH = 500;

export type Attribution = Partial<Record<(typeof STORED_KEYS)[number], string>>;

/** First landing with any ad param: remember them (plus where and when). Call once at startup. */
export function captureAttribution(): void {
  try {
    if (localStorage.getItem(STORAGE_KEY)) return;
    const params = new URLSearchParams(window.location.search);
    const found: Attribution = {};
    for (const k of PARAM_KEYS) {
      const v = params.get(k)?.trim();
      if (v) found[k] = v.slice(0, MAX_VALUE_LENGTH);
    }
    if (!Object.keys(found).length) return;
    found.landing_path = window.location.pathname.slice(0, MAX_VALUE_LENGTH);
    found.captured_at = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(found));
  } catch {
    /* storage blocked: no attribution for this visitor */
  }
}

/** What was captured, cleaned to the keys the API accepts; null if nothing. */
export function getAttribution(): Attribution | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Attribution = {};
    for (const k of STORED_KEYS) {
      const v = parsed?.[k];
      if (typeof v === 'string' && v.trim()) out[k] = v.trim().slice(0, MAX_VALUE_LENGTH);
    }
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}

export type PendingGoogleAuth = 'signup' | 'login';

/**
 * A Google sign-in just finished: `signup` if it created the account, else
 * `login`. GoogleCallback reloads the page right away, so the events (and,
 * for a signup, the attribution save) happen after the reload
 * (PendingAuthHandler), once the pixel, GA and session are up.
 */
export function markPendingGoogleAuth(kind: PendingGoogleAuth): void {
  try {
    sessionStorage.setItem(PENDING_GOOGLE_AUTH_KEY, kind);
  } catch {
    /* no-op */
  }
}

/** The pending Google sign-in, once (clears the mark); null if none. */
export function takePendingGoogleAuth(): PendingGoogleAuth | null {
  try {
    const v = sessionStorage.getItem(PENDING_GOOGLE_AUTH_KEY);
    if (!v) return null;
    sessionStorage.removeItem(PENDING_GOOGLE_AUTH_KEY);
    return v === 'login' ? 'login' : 'signup';
  } catch {
    return null;
  }
}
