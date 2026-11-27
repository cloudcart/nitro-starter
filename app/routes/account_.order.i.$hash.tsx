import {useLoaderData} from 'react-router';
import type {AnalyticsRouteHandle} from '@cloudcart/nitrogen';
import type {Route} from './+types/account_.order.i.$hash';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {OrderDetails} from '~/components/OrderDetails';
import {orderByLink} from '~/lib/order-by-link.server';

// A page that throws is titled by the root's `meta`.
/** The hash is a key: analytics reports the page with it masked, and the marketing pixels get nothing (B-390). */
export const handle = {analytics: {private: true}} satisfies AnalyticsRouteHandle;

export const meta: Route.MetaFunction = ({data, matches}) =>
  data ? privateMeta(metaTranslator(matches)('account.order.number', {number: data.order.orderNumber})) : [];

/**
 * /account/order/i/{hash} — an order, opened from the link in the store's e-mails, Viber messages and web pushes.
 * Needs no sign-in: the hash is the key, so a guest buyer sees the order too. The `_` keeps it out of `account.tsx`,
 * which asks a sign-in. `/account/order/{hash}`, the older link, shares this page.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  return orderByLink({context}, params.hash, 'INCREMENT_HASH');
}

export default function OrderByLink() {
  const {order, buyAgain} = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto max-w-page px-gutter py-10 md:px-gutter-md">
      <OrderDetails order={order} heading="h1" buyAgain={buyAgain} />
    </div>
  );
}
