import {Link, useLoaderData} from 'react-router';
import {getPaginationVariables, useTranslation} from '@cloudcart/nitrogen';
import {Money} from '@cloudcart/nitrogen-react';
import type {Route} from './+types/account.subscriptions._index';
import type {SubscriptionRowFragment} from 'storefrontapi.generated';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {missingResource} from '~/lib/missing';
import {AccountSection} from '~/components/AccountSection';
import {PaginatedTable} from '~/components/DataTable';
import {DateText} from '~/components/DateText';
import {Badge} from '~/components/ui/Badge';
import {EmptyState} from '~/components/ui/EmptyState';

export const meta: Route.MetaFunction = ({matches}) =>
  privateMeta(metaTranslator(matches)('account.nav.subscriptions'));

/**
 * /account/subscriptions — the customer's subscriptions, newest first, as the store's own account page lists them:
 * each opens its contract (`/account/subscriptions/{reference}`), where it is skipped, paused or resumed.
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const {customer, errors} = await context.customerAccount.query(SUBSCRIPTIONS_QUERY, {
    variables: getPaginationVariables(request, {pageBy: 20}),
  });
  if (!customer) throw missingResource(errors, 'Customer not found');

  return {subscriptions: customer.subscriptions};
}

export default function Subscriptions() {
  const {t} = useTranslation();
  const {subscriptions} = useLoaderData<typeof loader>();

  return (
    <AccountSection title={t('account.nav.subscriptions')}>
      {subscriptions.nodes.length ? (
        <PaginatedTable<SubscriptionRowFragment>
          caption={t('account.nav.subscriptions')}
          connection={subscriptions}
          rowKey={(row) => row.id}
          columns={[
            {
              header: t('account.subscriptions.reference'),
              cell: (row) => (
                <Link
                  to={`/account/subscriptions/${encodeURIComponent(row.reference)}`}
                  className="font-medium inline-link"
                >
                  {row.reference}
                </Link>
              ),
            },
            {
              header: t('account.subscription.plan'),
              cell: (row) => (
                <>
                  {row.planName}
                  <span className="block text-small text-muted">{row.planLabel}</span>
                </>
              ),
            },
            {
              header: t('account.table.status'),
              cell: (row) => (
                <Badge variant={row.status === 'ACTIVE' ? 'success' : 'neutral'}>
                  {t(`account.subscription.status.${row.status}`)}
                </Badge>
              ),
            },
            {
              header: t('account.subscription.nextDelivery'),
              cell: (row) => (row.nextDeliveryDate ? <DateText value={row.nextDeliveryDate} /> : null),
            },
            {
              header: t('account.subscription.recurringTotal'),
              cell: (row) => <Money data={row.recurringTotal} className="font-medium whitespace-nowrap" />,
              align: 'end',
            },
          ]}
        />
      ) : (
        <EmptyState text={t('account.subscriptions.none')} />
      )}
    </AccountSection>
  );
}

const SUBSCRIPTIONS_QUERY = `#graphql
  fragment SubscriptionRow on CustomerSubscription {
    id
    reference
    status
    planName
    planLabel
    nextDeliveryDate
    recurringTotal {
      amount
      currencyCode
      formatted
    }
  }
  query CustomerSubscriptions(
    $customerAccessToken: String!
    $first: Int
    $last: Int
    $startCursor: String
    $endCursor: String
  ) {
    customer(customerAccessToken: $customerAccessToken) {
      subscriptions(first: $first, last: $last, before: $startCursor, after: $endCursor) {
        nodes {
          ...SubscriptionRow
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
` as const;
