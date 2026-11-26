import type {Route} from './+types/download.product.private.$handle.$hash.$mask';
import {productFileLink} from '~/lib/product-file-link.server';

/** /download/product/private/{handle}/{hash}/{mask} — a private file by the hash of the order that holds it. */
export async function loader({params, request, context}: Route.LoaderArgs) {
  return productFileLink(
    {request, context},
    {access: 'PRIVATE', handle: params.handle, mask: params.mask, orderHash: params.hash},
  );
}
