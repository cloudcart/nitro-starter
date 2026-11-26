import {data, Form, useActionData, useLoaderData} from 'react-router';
import {getPaginationVariables, useTranslation} from '@cloudcart/nitrogen';
import {Money} from '@cloudcart/nitrogen-react';
import type {Route} from './+types/account.gift-cards';
import type {AccountGiftCardFragment} from 'storefrontapi.generated';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {missingResource} from '~/lib/missing';
import {AccountSection} from '~/components/AccountSection';
import {PaginatedTable} from '~/components/DataTable';
import {DateText} from '~/components/DateText';
import {FormStatus, type FormError} from '~/components/FormFields';
import {GiftCardStatusBadge} from '~/components/GiftCardStatusBadge';
import {EmptyState} from '~/components/ui/EmptyState';
import {API_ERROR, formFields, payloadOf, useSubmission} from '~/lib/action';
import {giftCardPath, giftCardPdfPath} from '~/lib/urls';

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('account.nav.giftCards'));

/**
 * /account/gift-cards — the gift cards the customer bought or redeemed, as the store's account page lists them: the
 * code masked, the value and state, the recipient, the card's page and PDF, and sending a bought card's e-mail again.
 * The buyer's e-mail links here. The page exists while the store runs the Gift Card app.
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const {customer, shop, errors} = await context.customerAccount.query(GIFT_CARDS_QUERY, {
    variables: getPaginationVariables(request, {pageBy: 25}),
  });
  if (!customer || !shop.giftCards) throw missingResource(errors, 'Gift cards not found');

  return {cards: customer.giftCards};
}

type ActionResult = {ok: boolean; errors: FormError[]};

/** Sends a bought card's e-mail to its recipient again. */
export async function action({request, context}: Route.ActionArgs) {
  const payload = payloadOf(
    await context.customerAccount.mutate(RESEND_MUTATION, {
      variables: {id: formFields(await request.formData()).text('id')},
    }),
    'customerGiftCardResend',
  );
  return data<ActionResult>(
    payload
      ? {ok: payload.customerUserErrors.length === 0, errors: payload.customerUserErrors}
      : {ok: false, errors: [API_ERROR]},
  );
}

export default function GiftCards() {
  const {t} = useTranslation();
  const {cards} = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const resending = useSubmission()?.get('id');

  return (
    <AccountSection title={t('account.nav.giftCards')}>
      {result?.ok && <FormStatus message={t('account.giftCards.resent')} />}
      {result && !result.ok && <FormStatus errors={result.errors} fields={[]} />}
      {cards.nodes.length ? (
        <PaginatedTable<AccountGiftCardFragment>
          caption={t('account.nav.giftCards')}
          connection={cards}
          rowKey={(card) => card.id}
          columns={[
            {header: t('giftCard.code'), cell: (card) => <span className="font-mono">{card.maskedCode}</span>},
            {header: t('account.table.date'), cell: (card) => <DateText value={card.createdAt} />},
            {header: t('account.table.status'), cell: (card) => <GiftCardStatusBadge status={card.status} />},
            {
              header: t('account.giftCards.recipient'),
              cell: (card) => (
                <>
                  {card.recipientName}
                  {card.recipientEmail && <span className="block text-small text-muted">{card.recipientEmail}</span>}
                </>
              ),
            },
            {
              header: t('account.table.amount'),
              cell: (card) => <Money data={card.amount} className="font-medium whitespace-nowrap" />,
              align: 'end',
            },
            {
              header: t('account.giftCards.actions'),
              cell: (card) => (
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <a href={giftCardPath(card.hash)} className="inline-link">
                    {t('account.giftCards.view')}
                  </a>
                  <a href={giftCardPdfPath(card.hash)} className="inline-link" target="_blank" rel="noopener">
                    {t('giftCard.pdf')}
                  </a>
                  {card.canResend && (
                    <Form method="post">
                      <input type="hidden" name="id" value={card.id} />
                      <button type="submit" aria-busy={resending === card.id || undefined} className="busy inline-link">
                        {t('account.giftCards.resend')}
                      </button>
                    </Form>
                  )}
                </div>
              ),
            },
          ]}
        />
      ) : (
        <EmptyState text={t('account.giftCards.none')} />
      )}
    </AccountSection>
  );
}

const GIFT_CARDS_QUERY = `#graphql
  fragment AccountGiftCard on GiftCard {
    id
    hash
    maskedCode
    amount {
      amount
      currencyCode
      formatted
    }
    status
    recipientName
    recipientEmail
    createdAt
    canResend
  }
  query AccountGiftCards(
    $customerAccessToken: String!
    $first: Int
    $last: Int
    $startCursor: String
    $endCursor: String
  ) {
    customer(customerAccessToken: $customerAccessToken) {
      giftCards(first: $first, last: $last, before: $startCursor, after: $endCursor) {
        nodes {
          ...AccountGiftCard
        }
        pageInfo {
          hasPreviousPage
          hasNextPage
          startCursor
          endCursor
        }
      }
    }
    shop {
      giftCards {
        redeemOnPage
      }
    }
  }
` as const;

const RESEND_MUTATION = `#graphql
  mutation AccountGiftCardResend($customerAccessToken: String!, $id: ID!) {
    customerGiftCardResend(customerAccessToken: $customerAccessToken, id: $id) {
      giftCard {
        id
      }
      customerUserErrors {
        field
        message
        code
      }
    }
  }
` as const;
