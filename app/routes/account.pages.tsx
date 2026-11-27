import {Link, useLoaderData} from 'react-router';
import {getPaginationVariables, useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/account.pages';
import type {MemberPageRowFragment} from 'storefrontapi.generated';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {missingResource} from '~/lib/missing';
import {productPath} from '~/lib/urls';
import {AccountSection} from '~/components/AccountSection';
import {PaginatedTable} from '~/components/DataTable';
import {DateText} from '~/components/DateText';
import {Badge} from '~/components/ui/Badge';
import {EmptyState} from '~/components/ui/EmptyState';

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('account.nav.memberPages'));

/**
 * /account/pages — the paid content the customer bought (the Membership app), as the store's own account lists it:
 * each page, the product that gave it and until when; a page opens at `/private-page/{handle}`.
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const {customer, errors} = await context.customerAccount.query(MEMBER_PAGES_QUERY, {
    variables: getPaginationVariables(request, {pageBy: 20}),
  });
  if (!customer) throw missingResource(errors, 'Customer not found');

  return {pages: customer.memberPages};
}

export default function MemberPages() {
  const {t} = useTranslation();
  const {pages} = useLoaderData<typeof loader>();

  return (
    <AccountSection title={t('account.nav.memberPages')}>
      {pages.nodes.length ? (
        <PaginatedTable<MemberPageRowFragment>
          caption={t('account.nav.memberPages')}
          connection={pages}
          rowKey={(row) => `${row.handle}:${row.productHandle ?? ''}:${row.expiresOn ?? ''}`}
          columns={[
            {
              header: t('account.memberPages.page'),
              cell: (row) =>
                row.expired ? (
                  row.title
                ) : (
                  <Link to={`/private-page/${encodeURIComponent(row.handle)}`} className="font-medium inline-link">
                    {row.title}
                  </Link>
                ),
            },
            {
              header: t('account.memberPages.product'),
              cell: (row) =>
                row.productHandle ? (
                  <Link to={productPath(row.productHandle)} className="inline-link">
                    {row.productTitle}
                  </Link>
                ) : null,
            },
            {
              header: t('account.memberPages.until'),
              // A day, not a moment: shown as it is, whatever the zone.
              cell: (row) =>
                row.expiresOn ? (
                  <DateText value={row.expiresOn} options={{dateStyle: 'medium', timeZone: 'UTC'}} />
                ) : (
                  t('account.memberPages.noEnd')
                ),
            },
            {
              header: t('account.table.status'),
              cell: (row) => (
                <Badge variant={row.expired ? 'neutral' : 'success'}>
                  {t(row.expired ? 'account.memberPages.expired' : 'account.memberPages.active')}
                </Badge>
              ),
            },
          ]}
        />
      ) : (
        <EmptyState text={t('account.memberPages.none')} />
      )}
    </AccountSection>
  );
}

const MEMBER_PAGES_QUERY = `#graphql
  fragment MemberPageRow on MemberPage {
    handle
    title
    productTitle
    productHandle
    expiresOn
    expired
  }
  query CustomerMemberPages(
    $customerAccessToken: String!
    $first: Int
    $last: Int
    $startCursor: String
    $endCursor: String
  ) {
    customer(customerAccessToken: $customerAccessToken) {
      memberPages(first: $first, last: $last, before: $startCursor, after: $endCursor) {
        nodes {
          ...MemberPageRow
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
