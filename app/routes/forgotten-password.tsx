import {redirect} from 'react-router';
import {signInPath} from '~/lib/urls';

/**
 * /forgotten-password — the classic storefront's "forgotten password" page. A Nitrogen storefront signs in with a code
 * sent to the e-mail, so a forgotten password needs no page of its own: the sign-in page (301).
 */
export function loader() {
  throw redirect(signInPath(), 301);
}
