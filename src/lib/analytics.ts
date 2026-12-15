import { isProductionHost } from './hosts';
import { onTokenPage } from './metaPixel';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_ID = 'G-R75M7T2JSN';

/** Logged-in account id (see gaSetUser). */
let currentUserId: string | null = null;

export function initGoogleAnalytics(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  if (!isProductionHost()) {
    return;
  }

  // GA sends the full page URL with its first page view. Pages whose URL
  // carries login tokens (Google callback, email verify, password reset)
  // must not start it; PageViewTracker calls this again on the next route,
  // and GA starts there with a clean URL (same rule as the Meta Pixel).
  if (onTokenPage()) {
    return;
  }

  // Prevent duplicate injection (this is called again on every route change)
  if (document.querySelector('script[data-ga-loader="true"]')) {
    return;
  }

  // Load the gtag library
  const loaderScript = document.createElement('script');
  loaderScript.async = true;
  loaderScript.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  loaderScript.setAttribute('data-ga-loader', 'true');
  document.head.appendChild(loaderScript);

  // Initialize gtag. If the session already resolved (GA waited on a token
  // page), the first page view carries the user id too.
  const configExtra = currentUserId ? `, { user_id: ${JSON.stringify(currentUserId)} }` : '';
  const initScript = document.createElement('script');
  initScript.type = 'text/javascript';
  initScript.text = `
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', '${GA_ID}'${configExtra});
  `;
  document.head.appendChild(initScript);
}

/**
 * Who is logged in, for GA's User-ID reports (logged-in users, cross-device).
 * The account UUID only, never an email or name. Called by AuthContext next
 * to Mixpanel's identify; `null` on logout. Remembered so a GA start that
 * happens after the session loaded still picks it up.
 */
export function gaSetUser(userId: string | null): void {
  currentUserId = userId;
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  try {
    window.gtag('set', { user_id: userId });
  } catch {
    /* no-op */
  }
}

/*
 * GA4 funnel events: signup / login → watch → bid, mostly sent from the same
 * places as the Meta Pixel events (metaPixel.ts). GA only loads on production hosts, so on
 * staging/local `window.gtag` is missing and these do nothing. They never
 * throw: analytics must not break the UI. To count them as conversions, mark
 * sign_up / login / watch_lot / place_bid as key events in GA Admin. To filter or
 * break down by lot_id / logged_in / source in reports, register them as
 * event-scoped custom dimensions there too.
 */
function gaEvent(name: string, params: Record<string, unknown>): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  try {
    window.gtag('event', name, params);
  } catch {
    /* no-op */
  }
}

/** Account created. GA4's recommended `sign_up` event. */
export function gaSignUp(method: 'email' | 'google'): void {
  gaEvent('sign_up', { method });
}

/**
 * Logged in to an existing account. GA4's recommended `login` event. A Google
 * sign-in that creates the account sends `sign_up` instead, not both.
 */
export function gaLogin(method: 'email' | 'google'): void {
  gaEvent('login', { method });
}

/**
 * Watch tapped (to add, not remove), before anything else happens. Logged
 * out, this is the start of watch → log in / sign up → watch saved; compare
 * with sign_up and watch_lot (source: after_login) to see who drops off.
 */
export function gaWatchClick(lotId: string, loggedIn: boolean): void {
  gaEvent('watch_click', { lot_id: lotId, logged_in: loggedIn ? 'yes' : 'no' });
}

/**
 * Lot added to the watchlist (the server saved it). `source` is `direct` for
 * a logged-in tap, `after_login` for a tap made while logged out that was
 * finished once they logged in or signed up.
 */
export function gaWatch(lotId: string, source: 'direct' | 'after_login'): void {
  gaEvent('watch_lot', { lot_id: lotId, source });
}

/** Bid placed; `value` is the max bid the bidder submitted. */
export function gaBid(lotId: string, value: number): void {
  gaEvent('place_bid', { lot_id: lotId, value, currency: 'USD' });
}

export function initHotjar(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  if (!isProductionHost()) {
    return;
  }

  // Prevent duplicate injection
  if (document.querySelector('script[data-hotjar-loader="true"]')) {
    return;
  }

  const hotjarId = 6477712;
  const hotjarSv = 6;

  // Inline init script (matches provided snippet behavior)
  const initScript = document.createElement('script');
  initScript.type = 'text/javascript';
  initScript.text = `
    (function(h,o,t,j,a,r){
        h.hj=h.hj||function(){(h.hj.q=h.hj.q||[]).push(arguments)};
        h._hjSettings={hjid:${hotjarId},hjsv:${hotjarSv}};
        a=o.getElementsByTagName('head')[0];
        r=o.createElement('script');r.async=1;
        r.src=t+h._hjSettings.hjid+j+h._hjSettings.hjsv;
        r.setAttribute('data-hotjar-loader','true');
        a.appendChild(r);
    })(window,document,'https://static.hotjar.com/c/hotjar-','.js?sv=');
  `;
  document.head.appendChild(initScript);
}
