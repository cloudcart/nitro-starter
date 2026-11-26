import type {Route} from './+types/auth.reset-password.$code';
import {signInByLink} from '~/lib/sign-in-link.server';

export {default, handle, meta} from './auth.confirm-email.$code';

/**
 * /auth/reset-password/{code} — the password link the store still e-mails: this storefront signs in by code, with no
 * password, so the link signs the customer in at once and confirms their e-mail, then the account.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  return signInByLink(context, 'RESET_PASSWORD', params.code);
}
