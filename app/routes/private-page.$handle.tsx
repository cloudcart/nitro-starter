import {data, redirect, useLoaderData} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/private-page.$handle';
import {errorMeta, metaTranslator, privateMeta} from '~/lib/meta';
import {missingResource} from '~/lib/missing';
import {signInPath} from '~/lib/urls';
import {PageContent} from '~/components/PageContent';
import {ButtonLink} from '~/components/ui/Button';

export const meta: Route.MetaFunction = ({error, data: loaderData, matches}) => {
  if (error || !loaderData) return errorMeta(matches);
  return privateMeta(loaderData.page?.title ?? metaTranslator(matches)('privatePage.noAccess'));
};

/**
 * /private-page/{handle} — a page of the store's paid content (the Membership app), as the store's own address shows
 * it: to a customer who bought access, signed in; otherwise the store's message (402). A visitor signed out signs in
 * first and comes back. A page that is not paid content, or inactive, is not found.
 */
export async function loader({url, params, context}: Route.LoaderArgs) {
  if (!(await context.customerAccount.isLoggedIn())) throw redirect(signInPath(url.pathname));

  const {customer, errors} = await context.customerAccount.query(PRIVATE_PAGE_QUERY, {
    variables: {handle: params.handle},
  });
  if (!customer) throw missingResource(errors, 'Customer not found');
  const found = customer.privatePage;
  if (!found) throw new Response('Not found', {status: 404});

  return found.hasAccess && found.page
    ? data({page: found.page, message: null})
    : data({page: null, message: found.message}, {status: 402});
}

export default function PrivatePage() {
  const {t} = useTranslation();
  const {page, message} = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto max-w-page px-gutter py-8 md:px-gutter-md">
      <div className="mx-auto max-w-reading">
        {page ? (
          <PageContent title={page.title} html={page.body} />
        ) : (
          <PageContent title={t('privatePage.noAccess')}>
            <p>{message}</p>
            <div>
              <ButtonLink to="/account/pages" variant="secondary">
                {t('privatePage.yours')}
              </ButtonLink>
            </div>
          </PageContent>
        )}
      </div>
    </div>
  );
}

const PRIVATE_PAGE_QUERY = `#graphql
  query PrivatePage($customerAccessToken: String!, $handle: String!) {
    customer(customerAccessToken: $customerAccessToken) {
      privatePage(handle: $handle) {
        hasAccess
        message
        page {
          title
          body
        }
      }
    }
  }
` as const;
