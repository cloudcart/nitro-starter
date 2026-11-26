import type {Route} from './+types/download.product.private.$handle.$mask';
import {productFileLink} from '~/lib/product-file-link.server';

/** /download/product/private/{handle}/{mask} — a private file, for the signed-in customer who ordered it. */
export async function loader({params, request, context}: Route.LoaderArgs) {
  return productFileLink({request, context}, {access: 'PRIVATE', handle: params.handle, mask: params.mask});
}
