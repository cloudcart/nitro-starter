import {redirect} from 'react-router';
import type {CustomerSignInLinkKind} from '@cloudcart/nitrogen';
import type {AppLoadContext} from 'react-router';

/**
 * The store's e-mailed sign-in links (`/auth/confirm-email/{code}`, `/auth/reset-password/{code}`): the link confirms
 * the customer's e-mail and signs them in at once, as they open it, then the account. A link that does not — used,
 * expired, wrong — answers the store's words for the page to show, and whether the visitor is signed in already (a
 * link opened a second time, after it signed them in).
 */
export async function signInByLink(context: AppLoadContext, kind: CustomerSignInLinkKind, code: string) {
  // The visitor's own session changes here: no cache keeps the answer.
  context.personal.mark('a sign-in by an e-mailed link');
  const {customerUserErrors} = await context.customerAccount.signInByLink(kind, code);
  // The session now holds the token; server.ts commits it with this response.
  if (customerUserErrors.length === 0) throw redirect('/account');

  return {message: customerUserErrors[0]?.message ?? null, signedIn: await context.customerAccount.isLoggedIn()};
}
