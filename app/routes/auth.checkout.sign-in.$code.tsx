import type {Route} from './+types/auth.checkout.sign-in.$code';
import {checkoutSessionAnswer} from '~/lib/checkout-session.server';

/**
 * /auth/checkout/sign-in/{code} — asked by the store's checkout page, in the buyer's browser, right after the buyer
 * signed in there: this session is signed in too, so they come back to the storefront signed in, and their next cart
 * goes to the checkout as theirs. The code works once, within two minutes, and only beside this storefront's own cart:
 * followed in any other browser it signs nobody in. Every storefront keeps this address — the checkout asks it by name.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  // The visitor's own session changes here: no cache keeps the answer.
  context.personal.mark('a sign-in made at the checkout');
  const cartId = context.cart.getCartId();
  if (!cartId) return checkoutSessionAnswer(false);

  const {customerUserErrors} = await context.customerAccount.signInFromCheckout(params.code, cartId);
  // The session now holds the token; server.ts commits it with this response.
  return checkoutSessionAnswer(customerUserErrors.length === 0);
}
