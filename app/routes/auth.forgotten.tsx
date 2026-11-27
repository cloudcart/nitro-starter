import {redirect} from 'react-router';
import {signInPath} from '~/lib/urls';

/** /auth/forgotten — the classic storefront's "forgotten password" form: here, sign-in by a code to the e-mail (301). */
export function loader() {
  throw redirect(signInPath(), 301);
}
