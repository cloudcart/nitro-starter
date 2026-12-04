import {data} from 'react-router';
import type {Route} from './+types/product-credit';
import {inBackground} from '~/lib/background';
import {CREDIT_OFFER_FRAGMENT} from '~/lib/product-extras';

/** The most a down payment may be: far above any price, below what a decimal of the API holds. */
const MAX_DOWN_PAYMENT = 1_000_000_000;

/**
 * One provider's offer for a variant at a down payment the buyer typed in its calculator (`CreditCalculator`):
 * `?variant=<id>&provider=<handle>&down=<amount>`. Only that provider is asked — another one may be an HTTP call to
 * its institution. A resource route; a failure answers no offer, and the calculator says there is no plan.
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const url = new URL(request.url);
  const variant = url.searchParams.get('variant');
  const provider = url.searchParams.get('provider');
  const down = Number(url.searchParams.get('down'));
  if (!variant || !provider || !Number.isFinite(down) || down < 0 || down > MAX_DOWN_PAYMENT) {
    return data({offer: null, down}, {status: 400});
  }

  const {storefront, customerAccount} = context;
  const answer = customerAccount.getBuyer().then((buyer) =>
    storefront.query(PRODUCT_CREDIT_QUERY, {
      variables: {variant, provider, downPayment: String(down), buyer},
    }),
  );
  const found = await inBackground(answer, null);
  const offers = found?.node?.__typename === 'ProductVariant' ? found.node.creditOffers : [];
  // With the down payment it is for: the calculator shows an answer only for the amount the buyer typed last.
  return {offer: offers.find((offer) => offer.provider.handle === provider) ?? null, down};
}

const PRODUCT_CREDIT_QUERY = `#graphql
  query ProductCredit($variant: ID!, $provider: String!, $downPayment: Decimal!, $buyer: BuyerInput)
  @inContext(buyer: $buyer) {
    node(id: $variant) {
      __typename
      ... on ProductVariant {
        creditOffers(downPayment: $downPayment, providerHandle: $provider) {
          ...CreditOffer
        }
      }
    }
  }
  ${CREDIT_OFFER_FRAGMENT}
` as const;
