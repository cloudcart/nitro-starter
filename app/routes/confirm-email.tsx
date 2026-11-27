import {redirect} from 'react-router';
import type {Route} from './+types/confirm-email';
import {signInPath} from '~/lib/urls';

/**
 * /confirm-email?code= — the classic storefront's older address of the e-mail confirmation link: the code goes on to
 * `/auth/confirm-email/{code}`, as the platform sends it (302). Without a code, the sign-in page.
 */
export function loader({url}: Route.LoaderArgs) {
  const code = url.searchParams.get('code')?.trim();
  throw redirect(code ? `/auth/confirm-email/${encodeURIComponent(code)}` : signInPath());
}
