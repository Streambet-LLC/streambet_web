import { isProductionHost } from './hosts';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function initGoogleAnalytics(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  if (!isProductionHost()) {
    return;
  }

  // Prevent duplicate injection
  if (document.querySelector('script[data-ga-loader="true"]')) {
    return;
  }

  const gaId = 'G-R75M7T2JSN';

  // Load the gtag library
  const loaderScript = document.createElement('script');
  loaderScript.async = true;
  loaderScript.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
  loaderScript.setAttribute('data-ga-loader', 'true');
  document.head.appendChild(loaderScript);

  // Initialize gtag
  const initScript = document.createElement('script');
  initScript.type = 'text/javascript';
  initScript.text = `
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);} 
    gtag('js', new Date());
    gtag('config', '${gaId}');
  `;
  document.head.appendChild(initScript);
}

/*
 * GA4 funnel events: signup → watch → bid, sent from the same places as the
 * Meta Pixel events (metaPixel.ts). GA only loads on production hosts, so on
 * staging/local `window.gtag` is missing and these do nothing. They never
 * throw: analytics must not break the UI. To count them as conversions, mark
 * sign_up / watch_lot / place_bid as key events in GA Admin.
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

/** Lot added to the watchlist. */
export function gaWatch(lotId: string): void {
  gaEvent('watch_lot', { lot_id: lotId });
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
