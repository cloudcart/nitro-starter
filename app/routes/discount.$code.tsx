import type {Route} from './+types/discount.$code';
import {discountLink} from '~/lib/discount-link.server';

/** /discount/{code} — a discount link at its other address: as `/cart/discount:{code}`. */
export async function loader({url, params, context}: Route.LoaderArgs) {
  const code = params.code.trim();
  if (!code) throw new Response('Not found', {status: 404});

  return discountLink({url, context}, code);
}
