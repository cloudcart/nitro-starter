import type {OrderLinkKind} from '@cloudcart/nitrogen/storefront-api-types';
import type {Route} from '../+types/root';
import {ORDER_DETAILS_FRAGMENT} from '~/components/OrderDetails';
import {missingResource} from '~/lib/missing';

/**
 * The order behind the hash of the link in the store's e-mails, Viber messages and web pushes, or the store's 404 —
 * for `/account/order/i/{hash}` and the older `/account/order/{hash}`. No sign-in: the hash is the key, as on the
 * platform's own page.
 */
export async function orderByLink({context}: Pick<Route.LoaderArgs, 'context'>, hash: string, kind: OrderLinkKind) {
  // The order's own data: whoever holds the link sees the buyer's addresses and items — no cache keeps the answer.
  context.personal.mark('an order by its link');
  const {orderByHash: order, errors} = await context.storefront.query(ORDER_BY_HASH_QUERY, {
    variables: {hash, kind},
    cache: context.storefront.CacheNone(),
  });
  if (!order) throw missingResource(errors, 'Order not found');

  // "Buy again" names the order by the same link.
  return {order, buyAgain: {orderHash: hash, kind}};
}

const ORDER_BY_HASH_QUERY = `#graphql
  query OrderByHash($hash: String!, $kind: OrderLinkKind!) {
    orderByHash(hash: $hash, kind: $kind) {
      ...OrderDetails
    }
  }
  ${ORDER_DETAILS_FRAGMENT}
` as const;
