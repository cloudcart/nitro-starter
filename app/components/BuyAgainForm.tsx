import {Form, useNavigation} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import type {OrderLinkKind} from '@cloudcart/nitrogen/storefront-api-types';
import {Button} from '~/components/ui/Button';

/** How the page opened the order: by the link the store sent (its hash and kind), or the signed-in buyer's own by id. */
export type BuyAgainTarget = {orderHash: string; kind: OrderLinkKind} | {orderId: string};

/** The address the form posts to: `/cart/reorder` puts the order's products into the cart, then shows the cart. */
export const BUY_AGAIN_PATH = '/cart/reorder';

/**
 * "Buy again" on an order's page, as the store's own account page offers it: the order's products go into the
 * visitor's cart. Shown only for an order the store lets repeat (`Order.reorderable`); works without JavaScript.
 */
export function BuyAgainForm({target}: {target: BuyAgainTarget}) {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const busy = navigation.state !== 'idle' && navigation.formAction === BUY_AGAIN_PATH;

  return (
    <Form method="post" action={BUY_AGAIN_PATH} title={t('account.order.buyAgainHelp')}>
      {'orderHash' in target ? (
        <>
          <input type="hidden" name="orderHash" value={target.orderHash} />
          <input type="hidden" name="kind" value={target.kind} />
        </>
      ) : (
        <input type="hidden" name="orderId" value={target.orderId} />
      )}
      <Button type="submit" variant="secondary" loading={busy}>
        {t('account.order.buyAgain')}
      </Button>
    </Form>
  );
}
