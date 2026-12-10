import type {Route} from '../routes/+types/product.$handle';
import {loadSelectedOptions} from '~/lib/product-page';

/**
 * A product's extras for the variant the address's options pick: the credit plans for its price and the store's shops
 * that have it, below the fold. The page renders without them if they fail (null). A product page's document streams
 * them (`routes/product.$handle.tsx`); a page opened in the browser asks them as it opens
 * (`routes/product-extras.$handle.tsx`, `useProductExtras`), so its route data — what a link's hover or a swipe loads
 * ahead — is the product alone.
 */
export function loadProductExtras({context, request}: Pick<Route.LoaderArgs, 'context' | 'request'>, handle: string) {
  const {storefront, customerAccount} = context;
  return Promise.all([customerAccount.getBuyer(), loadSelectedOptions({context, request}, handle)])
    .then(([buyer, selectedOptions]) =>
      storefront.query(PRODUCT_EXTRAS_QUERY, {
        variables: {handle, selectedOptions, buyer},
      }),
    )
    .catch((error: Error) => {
      console.error(error);
      return null;
    });
}

/**
 * A provider's offer for a variant's price, as the product page shows it and its side panel (`CreditDrawer`) lets
 * the buyer choose from: each plan's id (what the cart keeps), its instalments and what it costs in all.
 */
const CREDIT_OFFER_FRAGMENT = `#graphql
  fragment CreditOfferMoney on MoneyV2 {
    amount
    currencyCode
    formatted
  }
  fragment CreditOffer on ProductCreditOffer {
    provider {
      handle
      title
      imageUrl
    }
    plans {
      id
      months
      monthlyPayment {
        ...CreditOfferMoney
      }
      totalRepayment {
        ...CreditOfferMoney
      }
      interestRate
      annualPercentageRate
    }
  }
` as const;

const PRODUCT_EXTRAS_QUERY = `#graphql
  query ProductExtras(
    $handle: String!
    $selectedOptions: [SelectedOptionInput!]!
    $buyer: BuyerInput
  ) @inContext(buyer: $buyer) {
    product(handle: $handle) {
      selectedOrFirstAvailableVariant(selectedOptions: $selectedOptions, ignoreUnknownOptions: true, caseInsensitiveMatch: true) {
        id
        price {
          ...CreditOfferMoney
        }
        creditOffers {
          ...CreditOffer
        }
      }
      # Every store with a stock row; whether each has it now, with no count (T-848).
      stockByStore {
        available
        store {
          id
          name
          urlHandle
          city
        }
      }
    }
  }
  ${CREDIT_OFFER_FRAGMENT}
` as const;
