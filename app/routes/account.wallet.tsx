import {data, Link, redirect, useActionData, useLoaderData} from 'react-router';
import {getPaginationVariables, useTranslation} from '@cloudcart/nitrogen';
import {Money} from '@cloudcart/nitrogen-react';
import type {Route} from './+types/account.wallet';
import type {WalletActivityRowFragment} from 'storefrontapi.generated';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {missingResource} from '~/lib/missing';
import {AccountSection} from '~/components/AccountSection';
import {PaginatedTable} from '~/components/DataTable';
import {DateText} from '~/components/DateText';
import {type FormError, FormStatus} from '~/components/FormFields';
import {GiftCardRedeemForm} from '~/components/GiftCardRedeemForm';
import {CUSTOM_TOP_UP, WALLET_TOP_UP_FRAGMENT, WalletTopUpForm} from '~/components/WalletTopUpForm';
import {Badge} from '~/components/ui/Badge';
import {EmptyState} from '~/components/ui/EmptyState';
import {API_ERROR, formFields, integerOf, payloadOf} from '~/lib/action';
import {takeWalletNotice} from '~/lib/gift-cards.server';

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('account.nav.wallet'));

/**
 * /account/wallet — the customer's store credit: what they can spend, what expires soon, and what came in and went out.
 * The wallet-credited e-mail links to one credit (`?filters[id]=`). While the store runs the Gift Card app, a code is
 * redeemed here too; after a gift card's link, the page says what the store did.
 */
export async function loader({request, url, context}: Route.LoaderArgs) {
  const transactionId = integerOf(url.searchParams.get('filters[id]'));
  const {customer, shop, errors} = await context.customerAccount.query(WALLET_QUERY, {
    variables: {...getPaginationVariables(request, {pageBy: 25}), transactionId: transactionId?.toString() ?? null},
  });
  if (!customer) throw missingResource(errors, 'Customer not found');

  return {
    wallet: customer.wallet,
    filtered: transactionId !== undefined,
    redeems: Boolean(shop.giftCards),
    notice: takeWalletNotice(context),
  };
}

/**
 * "Top up": the store makes its own cart for the amount and answers the link to its checkout, where the customer pays;
 * the browser goes there. What the store refused comes back to the form.
 */
export async function action({request, context}: Route.ActionArgs) {
  const {text, optional} = formFields(await request.formData());
  const choice = text('amountId');
  const payload = payloadOf(
    await context.customerAccount.mutate(TOP_UP_MUTATION, {
      variables:
        choice === CUSTOM_TOP_UP
          ? {amountId: null, customAmount: optional('customAmount')}
          : {amountId: choice, customAmount: null},
    }),
    'customerWalletTopUp',
  );
  if (payload?.checkoutUrl) throw redirect(payload.checkoutUrl);

  return data<{errors: FormError[]}>({
    errors: payload?.customerUserErrors.length ? payload.customerUserErrors : [API_ERROR],
  });
}

export default function Wallet() {
  const {t} = useTranslation();
  const {wallet, filtered, redeems, notice} = useLoaderData<typeof loader>();
  const topUpErrors = useActionData<typeof action>()?.errors;

  return (
    <AccountSection title={t('account.nav.wallet')}>
      {notice &&
        (notice.ok ? (
          <FormStatus message={t('giftCard.redeem.done')} />
        ) : (
          <FormStatus errors={notice.errors} fields={[]} />
        ))}
      <div className="flex flex-col gap-1 rounded-card bg-surface p-6">
        <span className="text-small text-muted">{t('account.wallet.balance')}</span>
        <Money data={wallet.balance} className="text-title" />
        {wallet.expiringSoon && (
          <p className="text-small text-muted">
            {t('account.wallet.expiring')} <Money data={wallet.expiringSoon.amount} as="span" className="font-medium" />
            {wallet.expiringSoon.expiresAt && (
              <>
                {' '}
                {t('account.wallet.firstOn')} <DateText value={wallet.expiringSoon.expiresAt} />
              </>
            )}
          </p>
        )}
      </div>
      {wallet.topUp && (
        <div className="flex flex-col gap-3">
          <h3 className="text-subheading">{t('account.wallet.topUp')}</h3>
          <WalletTopUpForm topUp={wallet.topUp} errors={topUpErrors} />
        </div>
      )}
      {redeems && (
        <div className="flex flex-col gap-3">
          <h3 className="text-subheading">{t('giftCard.redeem.title')}</h3>
          <GiftCardRedeemForm />
        </div>
      )}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-subheading">{t('account.wallet.activity')}</h3>
          {filtered && (
            <Link to="/account/wallet" className="inline-link">
              {t('account.wallet.showAll')}
            </Link>
          )}
        </div>
        {wallet.activity.nodes.length ? (
          <PaginatedTable<WalletActivityRowFragment>
            caption={t('account.wallet.activity')}
            connection={wallet.activity}
            rowKey={(row) => row.id ?? `${row.date}-${row.orderNumber}`}
            columns={[
              {header: t('account.table.date'), cell: (row) => <DateText value={row.date} />},
              {
                header: t('account.wallet.what'),
                cell: (row) => (
                  <>
                    {row.message}
                    {row.note && <span className="block text-small text-muted">{row.note}</span>}
                  </>
                ),
              },
              {
                header: t('account.table.status'),
                cell: (row) =>
                  row.statusLabel ? (
                    <Badge variant={row.status === 'REJECTED' ? 'plain' : 'neutral'}>{row.statusLabel}</Badge>
                  ) : null,
              },
              {
                header: t('account.wallet.expires'),
                cell: (row) =>
                  row.expiresAt ? (
                    <span className={row.expiryState ? 'text-error' : undefined}>
                      <DateText value={row.expiresAt} />
                      {row.expiryState && (
                        <span className="block text-small">{t(`account.wallet.expiry.${row.expiryState}`)}</span>
                      )}
                    </span>
                  ) : null,
              },
              {
                header: t('account.table.amount'),
                cell: (row) => <Money data={row.amount} className="font-medium whitespace-nowrap" />,
                align: 'end',
              },
            ]}
          />
        ) : (
          <EmptyState text={t('account.wallet.none')} />
        )}
      </div>
    </AccountSection>
  );
}

const WALLET_QUERY = `#graphql
  fragment WalletActivityRow on WalletActivity {
    id
    date
    message
    amount {
      amount
      currencyCode
      formatted
    }
    status
    statusLabel
    note
    expiresAt
    expiryState
    orderNumber
  }
  query AccountWallet(
    $customerAccessToken: String!
    $transactionId: ID
    $first: Int
    $last: Int
    $startCursor: String
    $endCursor: String
  ) {
    customer(customerAccessToken: $customerAccessToken) {
      wallet {
        balance {
          amount
          currencyCode
          formatted
        }
        topUp {
          ...WalletTopUpFields
        }
        expiringSoon {
          amount {
            amount
            currencyCode
            formatted
          }
          expiresAt
        }
        activity(
          transactionId: $transactionId
          first: $first
          last: $last
          before: $startCursor
          after: $endCursor
        ) {
          nodes {
            ...WalletActivityRow
          }
          pageInfo {
            hasPreviousPage
            hasNextPage
            startCursor
            endCursor
          }
        }
      }
    }
    shop {
      giftCards {
        redeemOnPage
      }
    }
  }
  ${WALLET_TOP_UP_FRAGMENT}
` as const;

const TOP_UP_MUTATION = `#graphql
  mutation WalletTopUp($customerAccessToken: String!, $amountId: ID, $customAmount: Decimal) {
    customerWalletTopUp(customerAccessToken: $customerAccessToken, amountId: $amountId, customAmount: $customAmount) {
      checkoutUrl
      customerUserErrors {
        field
        message
        code
      }
    }
  }
` as const;
