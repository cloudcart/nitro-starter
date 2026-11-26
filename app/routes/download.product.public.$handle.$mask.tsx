import type {Route} from './+types/download.product.public.$handle.$mask';
import {productFileLink} from '~/lib/product-file-link.server';

/** /download/product/public/{handle}/{mask} — a product's public file, as its page links it (`?preview` for a PDF). */
export async function loader({params, request, context}: Route.LoaderArgs) {
  return productFileLink({request, context}, {access: 'PUBLIC', handle: params.handle, mask: params.mask});
}
