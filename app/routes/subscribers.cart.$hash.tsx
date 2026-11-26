import {redirect} from 'react-router';
import type {Route} from './+types/subscribers.cart.$hash';

/**
 * /subscribers/cart/{hash} — a campaign e-mail's cart or checkout link: the subscriber's cart comes into the visitor's
 * cart (a new one when there is none), as on the platform's own link; then the checkout when the link asks for it,
 * else the cart.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  // The visitor's own cart changes here: no cache keeps the answer.
  context.personal.mark("a subscriber's cart from its link");
  const {cart} = context;
  const result = await cart.restoreForSubscriber(params.hash);
  const headers = result.cart?.id ? cart.setCartId(result.cart.id) : new Headers();

  return redirect(result.checkout && result.cart?.totalQuantity ? result.cart.checkoutUrl : '/cart', {headers});
}
