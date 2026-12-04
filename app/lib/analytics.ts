import type {ListProductPayload} from '@cloudcart/nitrogen';
import type {ProductItemFragment} from 'storefrontapi.generated';
import {collectionPath} from '~/lib/urls';

type ViewedCategory = NonNullable<ListProductPayload['category']>;

/** A category as the marketing pixels report it: its address, and the categories from the top level to itself. */
export function viewedCategory(
  collection:
    | {
        id: string;
        title: string;
        onlineStoreUrl?: string | null;
        breadcrumb: Array<{id: string; title: string}>;
      }
    | undefined,
): ViewedCategory | undefined {
  if (!collection) return undefined;
  return {
    id: collection.id,
    title: collection.title,
    url: collectionPath(collection),
    path: collection.breadcrumb.map(({id, title}) => ({id, title})),
  };
}

/**
 * The products a listing shows, in order, for the list events of the merchant's marketing pixels
 * (`Analytics.CollectionView`, `VendorView`, `TagView`, `SearchView`): each by the variant its card shows.
 */
export function listedProducts(products: ProductItemFragment[]): ListProductPayload[] {
  return products.map((product) => {
    const variant = product.selectedOrFirstAvailableVariant;
    return {
      id: product.id,
      title: product.title,
      price: (variant?.price ?? product.priceRange.minVariantPrice).amount,
      vendor: product.vendor,
      // The brand's id beside its name and handle: a brand chosen in the listing's filter, by its handle, is known at once.
      ...(product.vendorDetails?.id
        ? {
            signal: {
              id: product.id,
              vendorId: product.vendorDetails.id,
              vendorName: product.vendor,
              vendorHandle: product.vendorDetails.handle,
            },
          }
        : {}),
      variantId: variant?.id,
      sku: variant?.sku,
      barcode: variant?.barcode,
      productType: product.productType,
    };
  });
}
