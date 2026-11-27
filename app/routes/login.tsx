import {redirect} from 'react-router';
import {signInPath} from '~/lib/urls';

/** /login — the classic storefront's short address of the sign-in page, kept for old links (301, as the platform). */
export function loader() {
  throw redirect(signInPath(), 301);
}
