import {redirect} from 'react-router';
import type {ProductFileAccess} from '@cloudcart/nitrogen/storefront-api-types';
import type {Route} from '../+types/root';
import {missingResource} from '~/lib/missing';

/**
 * A product file by the store's link (`/download/product/…`): the product page's public files and the private files of
 * an order's page — a redirect to the file's signed URL on the API, or the store's 404. Who may have a private file is
 * the platform's rule: by the order's hash, or the signed-in customer who ordered it.
 */
export async function productFileLink(
  {request, context}: Pick<Route.LoaderArgs, 'request' | 'context'>,
  file: {access: ProductFileAccess; handle: string; mask: string; orderHash?: string},
) {
  // A signed URL that expires, and a private file's: no cache keeps the answer.
  context.personal.mark('a product file by its link');
  const {productFileLink: link, errors} = await context.storefront.query(PRODUCT_FILE_LINK_QUERY, {
    variables: {...file, orderHash: file.orderHash ?? null, buyer: await context.customerAccount.getBuyer()},
    cache: context.storefront.CacheNone(),
  });
  if (!link) throw missingResource(errors, 'File not found');

  const preview = new URL(request.url).searchParams.has('preview');
  return redirect(preview && link.viewUrl ? link.viewUrl : link.url);
}

const PRODUCT_FILE_LINK_QUERY = `#graphql
  query ProductFileLink(
    $handle: String!
    $mask: String!
    $access: ProductFileAccess!
    $orderHash: String
    $buyer: BuyerInput
  ) @inContext(buyer: $buyer) {
    productFileLink(handle: $handle, mask: $mask, access: $access, orderHash: $orderHash) {
      url
      viewUrl
    }
  }
` as const;
