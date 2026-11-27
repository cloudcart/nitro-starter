import {redirect, useLoaderData} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/cart_.add.$variant.($quantity)';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {integerOf} from '~/lib/action';
import {ButtonLink} from '~/components/ui/Button';

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('cartAdd.title'));

/**
 * /cart/add/{variant}/{quantity?} — a buy button from the store's campaigns: the product goes into the visitor's cart
 * (a new one when there is none), then the cart, as the platform's own link. What the cart refuses — stock, limits, a
 * product no longer sold — is shown in the store's words.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  // The visitor's own cart changes here: no cache keeps the answer.
  context.personal.mark('a product added by its link');
  const {cart} = context;
  const variant = params.variant.trim();
  const merchandiseId = /^\d+$/.test(variant) ? `gid://cloudcart/ProductVariant/${variant}` : variant;
  const quantity = params.quantity === undefined ? 1 : integerOf(params.quantity);
  if (!quantity || quantity < 1) throw new Response('Not found', {status: 404});

  const result = await cart.addLines([{merchandiseId, quantity}]);
  const headers = result.cart?.id ? cart.setCartId(result.cart.id) : new Headers();
  const refused = result.userErrors ?? [];
  if (result.cart && refused.length === 0) throw redirect('/cart', {headers});

  return {message: refused[0]?.message ?? null};
}

export default function CartAddRefused() {
  const {t} = useTranslation();
  const {message} = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto flex max-w-form-page flex-col items-start gap-6 px-gutter py-10 md:px-gutter-md">
      <h1 className="text-title">{t('cartAdd.title')}</h1>
      {message && <p>{message}</p>}
      <ButtonLink to="/cart">{t('cartAdd.toCart')}</ButtonLink>
    </div>
  );
}
