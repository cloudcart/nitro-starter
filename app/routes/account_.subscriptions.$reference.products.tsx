import type {Route} from './+types/account_.subscriptions.$reference.products';

const PRIVATE = {'Cache-Control': 'private, no-store'};

/** What a product search answers: the products the subscription may take, each with its variants. */
export type SubscriptionProductsAnswer = {
  products: NonNullable<Awaited<ReturnType<typeof search>>>;
};

/** Its answer depends on its address alone: a save on the subscription page does not search again. */
export function shouldRevalidate() {
  return false;
}

/**
 * GET /account/subscriptions/{reference}/products?q=… — the products the signed-in customer may add to one of their
 * subscriptions (those its plan is offered on, in stock), for the subscription page's product editor
 * (`useFetcher().load()`). Asked on the server, so the customer's access token never reaches the browser. Empty for a
 * visitor who is not signed in, a subscription that is not theirs, or one whose products cannot be changed now.
 */
export async function loader({params, request, context}: Route.LoaderArgs) {
  const query = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100);
  const empty: SubscriptionProductsAnswer = {products: []};
  if (!(await context.customerAccount.isLoggedIn())) return Response.json(empty, {headers: PRIVATE});

  const products = await search(context, params.reference, query).catch((error: unknown) => {
    console.error(error);
    return null;
  });
  return Response.json(products ? {products} : empty, {headers: PRIVATE});
}

async function search(context: Route.LoaderArgs['context'], id: string, query: string) {
  const {customer} = await context.customerAccount.query(ELIGIBLE_PRODUCTS_QUERY, {
    variables: {id, query: query || null},
  });
  return customer?.subscriptionEligibleProducts ?? null;
}

const ELIGIBLE_PRODUCTS_QUERY = `#graphql
  query SubscriptionEligibleProducts($customerAccessToken: String!, $id: ID!, $query: String) {
    customer(customerAccessToken: $customerAccessToken) {
      subscriptionEligibleProducts(id: $id, query: $query, first: 20) {
        productId
        title
        imageUrl
        variants {
          id
          title
          price {
            amount
            currencyCode
            formatted
          }
        }
      }
    }
  }
` as const;
