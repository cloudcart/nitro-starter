import {data, redirect, useActionData} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/cart_.reorder';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {ButtonLink} from '~/components/ui/Button';

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('reorder.title'));

/**
 * /cart/reorder — where "Buy again" posts (`BuyAgainForm`): the order's products go into the visitor's cart (a new one
 * when there is none) through the cart's own rules, then the cart. When the store refused some of them — no longer
 * sold, too few left — its words are shown, the others already in the cart.
 */
export async function action({request, context}: Route.ActionArgs) {
  // The visitor's own cart changes here: no cache keeps the answer.
  context.personal.mark("an order's products added again");
  const form = await request.formData().catch(() => new FormData());
  const orderHash = String(form.get('orderHash') ?? '').trim();
  const orderId = String(form.get('orderId') ?? '').trim();
  const kind = form.get('kind') === 'ORDER' ? 'ORDER' : 'INCREMENT_HASH';
  if (!orderHash && !orderId) throw new Response('Bad request', {status: 400});

  const {cart} = context;
  const result = await cart.addFromOrder(orderHash ? {orderHash, kind} : {orderId});
  const headers = result.cart?.id ? cart.setCartId(result.cart.id) : new Headers();
  const refused = result.userErrors ?? [];
  if (result.cart && refused.length === 0) throw redirect('/cart', {headers});

  // Refused line by line, the order's other products are in the cart; refused as a whole, none is.
  const partly = refused.length > 0 && refused.every((error) => ['lines', 'bundles'].includes(error.field?.[0] ?? ''));
  return data({messages: refused.map((error) => error.message), partly}, {headers});
}

export default function ReorderRefused() {
  const {t} = useTranslation();
  // Opened by its address alone, with nothing posted, the page only leads to the cart.
  const answer = useActionData<typeof action>();
  const messages = answer?.messages;

  return (
    <div className="mx-auto flex max-w-form-page flex-col items-start gap-6 px-gutter py-10 md:px-gutter-md">
      <h1 className="text-title">{t('reorder.title')}</h1>
      {answer?.partly && <p>{t('reorder.refused')}</p>}
      {messages && messages.length > 0 && (
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
      <ButtonLink to="/cart">{t('reorder.toCart')}</ButtonLink>
    </div>
  );
}
