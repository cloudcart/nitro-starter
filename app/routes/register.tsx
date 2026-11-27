import {redirect} from 'react-router';
import {registerPath} from '~/lib/urls';

/** /register — the classic storefront's short address of the registration page, kept for old links (301, as the platform). */
export function loader() {
  throw redirect(registerPath(), 301);
}
