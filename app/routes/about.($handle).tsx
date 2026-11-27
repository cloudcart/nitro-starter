import {redirect} from 'react-router';
import type {Route} from './+types/about.($handle)';

/** /about and /about/{product} — the classic storefront's other address of the contact page, and of a product's question (301). */
export function loader({url, params}: Route.LoaderArgs) {
  const target = params.handle ? `/contacts/${encodeURIComponent(params.handle)}` : '/contacts';
  throw redirect(target + url.search, 301);
}
