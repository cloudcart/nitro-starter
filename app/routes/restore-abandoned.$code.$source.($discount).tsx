import {redirect} from 'react-router';
import type {Route} from './+types/restore-abandoned.$code.$source.($discount)';

/**
 * /restore-abandoned/{code}/{source}/{discount?} — the link in the store's abandoned-cart e-mail: the cart it names
 * comes back into the visitor's cart (a new one when there is none), with the link's discount code, as on the
 * platform's own link; then the cart. A code that matches nothing shows the cart as it is.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  // The visitor's own cart changes here: no cache keeps the answer.
  context.personal.mark('a cart restored from its link');
  const {cart} = context;
  const result = await cart.restoreAbandoned({code: params.code, source: params.source, discountCode: params.discount});
  const headers = result.cart?.id ? cart.setCartId(result.cart.id) : new Headers();

  return redirect('/cart', {headers});
}
