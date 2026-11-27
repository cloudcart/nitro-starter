import {getPaginationVariables} from '@cloudcart/nitrogen';
import type {Route as CategoryRoute} from '../routes/+types/category.$handle';
import {getFiltersFromParams, getSortFromParams} from '~/lib/filters';
import {MARKETING_FILTER_FRAGMENT, PRODUCT_ITEM_FRAGMENT} from '~/lib/fragments';
import {PRODUCT_REVIEW_DISPLAY_FRAGMENT} from '~/components/ReviewDisplay';
import {missingResource} from '~/lib/missing';

/**
 * A category (/category/{handle}) or a smart collection (/selection/{handle}):
 * the same data, at the address of its kind. The API is asked for that kind
 * only, so a handle that a category and a smart collection share reaches each
 * at its own address, and a handle of the other kind alone is a 404. With `bundles`, only the category's bundles.
 */
export async function loadCollection(
  {context, params, request, url}: Pick<CategoryRoute.LoaderArgs, 'context' | 'params' | 'request' | 'url'>,
  kind: 'category' | 'selection',
  {bundles = false}: {bundles?: boolean} = {},
) {
  const {handle} = params;
  const {storefront, customerAccount} = context;
  const {sortKey, reverse} = getSortFromParams(url.searchParams);

  const {collection, productReviewSettings, indexing, errors} = await storefront.query(COLLECTION_QUERY, {
    variables: {
      handle,
      kind: kind === 'category' ? 'CATEGORY' : 'SMART_COLLECTION',
      ...getPaginationVariables(request, {pageBy: 24}),
      // A category's bundles (/bundles/category/{handle}) are its products of type bundle, as the store's own page.
      filters: bundles
        ? [...getFiltersFromParams(url.searchParams), {isBundle: true}]
        : getFiltersFromParams(url.searchParams),
      sortKey,
      reverse,
      buyer: await customerAccount.getBuyer(),
    },
  });

  if (!collection) throw missingResource(errors, `Collection ${handle} not found`);

  // The merchant's rating settings, for the cards (`ReviewDisplayProvider`).
  return {collection, reviewDisplay: productReviewSettings, indexing};
}

const COLLECTION_QUERY = `#graphql
  query Collection(
    $handle: String!
    $kind: CollectionKind!
    $first: Int
    $last: Int
    $startCursor: String
    $endCursor: String
    $filters: [ProductFilter!]
    $sortKey: ProductSortKeys
    $reverse: Boolean
    $buyer: BuyerInput
  ) @inContext(buyer: $buyer) {
    productReviewSettings {
      ...ProductReviewDisplay
    }
    # Whether search engines may index this view, by the store's SEO setting (T-671).
    indexing: listingIndexing(filters: $filters, sortKey: $sortKey) {
      indexable
    }
    collection(handle: $handle, kind: $kind) {
      id
      handle
      title
      onlineStoreUrl
      description
      descriptionHtml
      image {
        url
        altText
        width
        height
      }
      seo {
        title
        description
      }
      breadcrumb {
        id
        title
        onlineStoreUrl
      }
      children(first: 50, withProducts: true) {
        nodes {
          title
          onlineStoreUrl
        }
      }
      products(
        first: $first
        last: $last
        before: $startCursor
        after: $endCursor
        filters: $filters
        sortKey: $sortKey
        reverse: $reverse
      ) {
        totalCount
        filters {
          ...ListingFilter
        }
        marketingFilters {
          ...MarketingFilter
        }
        nodes {
          ...ProductItem
        }
        pageInfo {
          hasPreviousPage
          hasNextPage
          endCursor
          startCursor
        }
      }
    }
  }
  ${PRODUCT_ITEM_FRAGMENT}
  ${MARKETING_FILTER_FRAGMENT}
  ${PRODUCT_REVIEW_DISPLAY_FRAGMENT}
` as const;
