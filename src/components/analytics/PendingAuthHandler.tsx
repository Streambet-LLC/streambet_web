import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuthContext } from '@/contexts/AuthContext';
import { api } from '@/integrations/api/client';
import { getAttribution, takePendingGoogleAuth } from '@/lib/attribution';
import { pixelCompleteRegistration } from '@/lib/metaPixel';
import { gaLogin, gaSetUser, gaSignUp } from '@/lib/analytics';
import { track, MixpanelEvent } from '@/lib/mixpanel';

/**
 * Finishes a Google sign-in: GoogleCallback marks it and reloads, and once
 * the session is back this sends the events.
 *  - signup (the sign-in created the account): Meta CompleteRegistration, GA
 *    sign_up, and saves the first-touch ad attribution on the account (email
 *    sign-ups send it with the register call instead). Mixpanel's signup
 *    event comes from the server.
 *  - login (existing account): GA login and Mixpanel Logged In, like the
 *    email login on the Login page.
 * Mounted once, app-wide. No UI.
 *
 * It waits until we're off the callback page: the session can already load
 * there (the tokens are stored before it's fetched), but the Pixel and GA
 * stay off on that page because its URL carries the tokens.
 */
export default function PendingAuthHandler(): null {
  const { session } = useAuthContext();
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname.startsWith('/auth/google-callback')) return;
    if (!session?.user?.id) return;
    const pending = takePendingGoogleAuth();
    if (!pending) return;
    // This child effect runs before AuthContext's, so set GA's user here
    // first; the event then counts for the logged-in user.
    gaSetUser(session.user.id);
    if (pending === 'login') {
      gaLogin('google');
      track(MixpanelEvent.LOGGED_IN, { method: 'google' });
      return;
    }
    pixelCompleteRegistration();
    gaSignUp('google');
    const attribution = getAttribution();
    if (attribution) {
      // Best effort: a failure only loses the tag, never the account.
      api.auth.saveSignupAttribution(attribution).catch(() => undefined);
    }
  }, [session?.user?.id, pathname]);
  return null;
}
