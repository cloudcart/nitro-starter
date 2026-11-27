import {data, Link, useLoaderData} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/contacts_.$handle';
import {errorMeta, metaTranslator, privateMeta} from '~/lib/meta';
import {buyerUserAgent, type FormError} from '~/components/FormFields';
import {PageContent} from '~/components/PageContent';
import {ProductInquiryForm, type ProductFormResult} from '~/components/ProductRequestForms';
import {STORE_CONTACT_FRAGMENT, StoreContact} from '~/components/StoreContact';
import {FORM_USER_ERROR_FRAGMENT, POLICY_FRAGMENT} from '~/lib/fragments';
import {RouteErrorBoundary} from '~/components/RouteError';
import {API_ERROR, formFields, payloadOf} from '~/lib/action';
import {productPath} from '~/lib/urls';

/** An action's error shows inside the store's layout, translated (B-201). */
export const ErrorBoundary = RouteErrorBoundary;

/** A form about one product: kept out of search results, its link to the product followed. */
export const meta: Route.MetaFunction = ({error, matches, loaderData}) => {
  if (error || !loaderData) return errorMeta(matches);
  return privateMeta(`${metaTranslator(matches)('product.inquiry.title')}: ${loaderData.subject}`, {follow: true});
};

/**
 * /contacts/{product}?variant_id= — the classic storefront's link that asks the store about one product (and one of
 * its variants): the store's contact and the product page's own question form, as the platform's product request.
 * A product the store no longer sells, or a variant not its own, is not found.
 */
export async function loader({url, params, context}: Route.LoaderArgs) {
  const variant = url.searchParams.get('variant_id')?.trim();
  const variantIds = variant ? [/^\d+$/.test(variant) ? `gid://cloudcart/ProductVariant/${variant}` : variant] : [];

  const [{shop, policies, product, nodes}, isLoggedIn] = await Promise.all([
    context.storefront.query(CONTACT_PRODUCT_QUERY, {
      variables: {handle: params.handle, variantIds},
      cache: context.storefront.CacheShort(),
    }),
    context.customerAccount.isLoggedIn(),
  ]);
  if (!product) throw new Response('Not found', {status: 404});

  const chosen = nodes[0] && 'selectedOptions' in nodes[0] ? nodes[0] : null;
  if (variantIds.length && chosen?.product.id !== product.id) throw new Response('Not found', {status: 404});

  // The subject names the variant's options as the platform's request does: "Shirt (Colour: Red; Size: M)".
  const options = chosen?.selectedOptions.map((option) => `${option.name}: ${option.value}`).join('; ');
  const subject = options ? `${product.title} (${options})` : product.title;

  return {shop, policies, product, variantId: chosen?.id, subject, isLoggedIn};
}

export async function action({request, context}: Route.ActionArgs) {
  const form = await request.formData();
  const {text, optional} = formFields(form);

  const contactFormSubmit = payloadOf(
    await context.storefront.mutate(CONTACT_PRODUCT_MUTATION, {
      variables: {
        buyer: await context.customerAccount.getBuyer(),
        input: {
          productId: optional('productId'),
          variantId: optional('variantId'),
          subject: text('subject'),
          message: text('message'),
          firstName: optional('firstName'),
          lastName: optional('lastName'),
          email: optional('email'),
          phone: optional('phone'),
          acceptedPolicyIds: form.getAll('acceptedPolicyIds').map(String),
          buyerUserAgent: buyerUserAgent(request),
        },
      },
    }),
    'contactFormSubmit',
  );

  const errors: FormError[] = contactFormSubmit ? contactFormSubmit.userErrors : [API_ERROR];
  return data<ProductFormResult>({
    intent: 'inquiry',
    ok: errors.length === 0,
    message: contactFormSubmit?.message,
    errors,
  });
}

export default function ContactAboutProduct() {
  const {t} = useTranslation();
  const {shop, policies, product, variantId, subject, isLoggedIn} = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto max-w-wide px-gutter py-10 md:px-gutter-md">
      <PageContent title={t('contact.title')}>
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div className="self-start rounded-card bg-surface p-6">
            <StoreContact name={shop.name} contact={shop.contact} className="text-foreground" />
          </div>
          <section className="flex flex-col gap-4">
            <Link to={productPath(product.handle)} className="font-medium inline-link">
              {subject}
            </Link>
            <ProductInquiryForm
              productId={product.id}
              variantId={variantId}
              productTitle={subject}
              policies={policies}
              isLoggedIn={isLoggedIn}
            />
          </section>
        </div>
      </PageContent>
    </div>
  );
}

const CONTACT_PRODUCT_QUERY = `#graphql
  query ContactProduct($handle: String!, $variantIds: [ID!]!) {
    shop {
      name
      contact {
        ...StoreContact
      }
    }
    policies(form: CONTACTS) {
      ...FormPolicy
    }
    product(handle: $handle) {
      id
      title
      handle
    }
    nodes(ids: $variantIds) {
      ... on ProductVariant {
        id
        selectedOptions {
          name
          value
        }
        product {
          id
        }
      }
    }
  }
  ${POLICY_FRAGMENT}
  ${STORE_CONTACT_FRAGMENT}
` as const;

const CONTACT_PRODUCT_MUTATION = `#graphql
  mutation ContactProductSubmit($input: ContactFormInput!, $buyer: BuyerInput) @inContext(buyer: $buyer) {
    contactFormSubmit(input: $input) {
      message
      userErrors {
        ...FormUserErrorFields
      }
    }
  }
  ${FORM_USER_ERROR_FRAGMENT}
` as const;
