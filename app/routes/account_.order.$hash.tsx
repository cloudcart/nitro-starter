import type {Route} from './+types/account_.order.$hash';
import {orderByLink} from '~/lib/order-by-link.server';

export {default, handle, meta} from './account_.order.i.$hash';

/** /account/order/{hash} — the older shape of the order's link, by the order's id: the same page. */
export async function loader({params, context}: Route.LoaderArgs) {
  return orderByLink({context}, params.hash, 'ORDER');
}
