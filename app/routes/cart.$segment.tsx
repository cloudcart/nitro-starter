import {redirect} from 'react-router';
import {localRedirectPath} from '@cloudcart/nitrogen';
import type {Route} from './+types/cart.$segment';

/**
 * /cart/discount:{code} — a discount link, at the address the platform gives
 * them. As there, the code goes on the cart, and the visitor goes on to the
 * checkout when the cart has products, or to the home page while it is empty.
 * A `?redirect=` path on this storefront is followed instead.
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

  const result = await cart.updateDiscountCodes([code]);
  const headers = result.cart?.id ? cart.setCartId(result.cart.id) : new Headers();

  const to =
    localRedirectPath(url.searchParams.get('redirect')) ?? (result.cart?.totalQuantity ? result.cart.checkoutUrl : '/');
  return redirect(to, {headers});
}
