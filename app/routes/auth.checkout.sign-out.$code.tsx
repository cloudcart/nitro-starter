import type {Route} from './+types/auth.checkout.sign-out.$code';
import {checkoutSessionAnswer} from '~/lib/checkout-session.server';

/**
 * /auth/checkout/sign-out/{code} — asked by the store's checkout page, in the buyer's browser, right after the buyer
 * signed out there: this session is signed out too. Unlike `/auth/logout` it is a link, and safe as one: the code works
 * once, within two minutes, and ends only the session of the customer it was made for. Every storefront keeps this
 * address — the checkout asks it by name.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  // The visitor's own session changes here: no cache keeps the answer.
  context.personal.mark('a sign-out made at the checkout');
  const {customerUserErrors} = await context.customerAccount.signOutFromCheckout(params.code);
  return checkoutSessionAnswer(customerUserErrors.length === 0);
}
