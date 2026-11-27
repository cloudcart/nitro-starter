import {useLoaderData} from 'react-router';
import {keptPageLoader} from '@cloudcart/nitrogen-react';
import type {Route} from './+types/bundles.category.$handle';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {CollectionView} from '~/components/CollectionView';
import {loadCollection} from '~/lib/collection';
import {skipCartAndWishlistRevalidation} from '~/lib/cart';
import {SHARED_PAGE} from '~/lib/page-cache';

/** The same page for every visitor: served from the page cache (`server.ts`). */
export const handle = SHARED_PAGE;

/** Shown from the data this tab kept on a step back, or loaded on a link's intent (`KEPT_PAGES`). */
export const clientLoader = (args: Route.ClientLoaderArgs) => keptPageLoader(args);

// A view of a category the category's own page already gives search engines: not indexed, its links followed.
export const meta: Route.MetaFunction = ({data, matches}) =>
  data ? privateMeta(`${metaTranslator(matches)('listing.bundles')}: ${data.collection.title}`, {follow: true}) : [];

export const shouldRevalidate = skipCartAndWishlistRevalidation;

/** /bundles/category/{handle} — a category's bundles, as the store's own page lists them, with facets and pages. */
export async function loader(args: Route.LoaderArgs) {
  return loadCollection(args, 'category', {bundles: true});
}

export default function BundleCategory() {
  const {collection, reviewDisplay} = useLoaderData<typeof loader>();
  return <CollectionView collection={collection} reviewDisplay={reviewDisplay} bundles />;
}
