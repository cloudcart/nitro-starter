import {redirect} from 'react-router';
import type {Route} from './+types/cart.$segment';
import {discountLink} from '~/lib/discount-link.server';

/**
 * /cart/discount:{code} — a discount link, at the address the platform gives
 * them (`discountLink`).
 *
 * /cart/{key} — a cart shared by its link, and where the platform's own links
 * send a visitor: as there, its lines are copied into the visitor's cart (a
 * new one when there is none), then the cart.
 */
export async function loader({url, context, params}: Route.LoaderArgs) {
  const {cart} = context;

  if (/^[A-Za-z0-9]{32,}$/.test(params.segment)) {
    // The visitor's own cart changes here: no cache keeps the answer.
    context.personal.mark('a cart shared by its link');
    const linked = await cart.addFromLink(params.segment);
    return redirect('/cart', {headers: linked.cart?.id ? cart.setCartId(linked.cart.id) : new Headers()});
  }

  const code = /^discount:(.+)$/.exec(params.segment)?.[1]?.trim();
  if (!code) throw new Response('Not found', {status: 404});

  return discountLink({url, context}, code);
}
