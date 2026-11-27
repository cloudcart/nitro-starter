import {Link, useLoaderData} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/account.order-view.$id';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {ORDER_DETAILS_FRAGMENT, OrderDetails} from '~/components/OrderDetails';
import {missingResource} from '~/lib/missing';

export const meta: Route.MetaFunction = ({data, matches}) => {
  const t = metaTranslator(matches);
  return privateMeta(data ? t('account.order.number', {number: data.order.orderNumber}) : t('account.nav.orders'));
};

/** /account/order-view/{id} — one of the customer's orders. */
export async function loader({params, context}: Route.LoaderArgs) {
  const {order, errors} = await context.customerAccount.query(ORDER_QUERY, {variables: {id: params.id}});
  if (!order) throw missingResource(errors, 'Order not found');

  return {order};
}

export default function OrderView() {
  const {t} = useTranslation();
  const {order} = useLoaderData<typeof loader>();

  return (
    <OrderDetails
      order={order}
      buyAgain={{orderId: order.id}}
      back={
        <Link to="/account/orders" className="text-small text-muted">
          <span aria-hidden="true">← </span>
          {t('account.order.back')}
        </Link>
      }
    />
  );
}

const ORDER_QUERY = `#graphql
  query CustomerOrder($customerAccessToken: String!, $id: ID!) {
    order(customerAccessToken: $customerAccessToken, id: $id) {
      ...OrderDetails
    }
  }
  ${ORDER_DETAILS_FRAGMENT}
` as const;
