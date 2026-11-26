import {redirect} from 'react-router';
import {type AnalyticsRouteHandle, getVisitorIdFromCookieHeader, useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/subscribers.verify.$hash';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {ButtonLink} from '~/components/ui/Button';

/** The hash is a key: analytics reports the page with it masked, and the marketing pixels get nothing (B-390). */
export const handle = {analytics: {private: true}} satisfies AnalyticsRouteHandle;

export const meta: Route.MetaFunction = ({matches}) =>
  privateMeta(metaTranslator(matches)('subscriber.verified.title'));

/**
 * /subscribers/verify/{hash} — the link in the store's confirmation e-mail: it confirms the subscriber's e-mail
 * address as it opens, as the platform's own page does, and says so. A link that confirms nothing goes home, as there.
 */
export async function loader({params, request, context}: Route.LoaderArgs) {
  context.personal.mark('a subscriber by the confirmation link');
  const {subscriberEmailVerify} = await context.storefront.mutate(EMAIL_VERIFY_MUTATION, {
    variables: {hash: params.hash, visitorId: getVisitorIdFromCookieHeader(request.headers.get('cookie'))},
  });
  if (!subscriberEmailVerify?.verified) throw redirect('/');

  return {verified: true};
}

export default function SubscriberVerified() {
  const {t} = useTranslation();

  return (
    <div className="mx-auto flex max-w-form-page flex-col items-start gap-6 px-gutter py-10 md:px-gutter-md">
      <h1 className="text-title">{t('subscriber.verified.title')}</h1>
      <p>{t('subscriber.verified.text')}</p>
      <ButtonLink to="/">{t('subscriber.verified.home')}</ButtonLink>
    </div>
  );
}

const EMAIL_VERIFY_MUTATION = `#graphql
  mutation SubscriberEmailVerify($hash: String!, $visitorId: String) {
    subscriberEmailVerify(hash: $hash, visitorId: $visitorId) {
      verified
    }
  }
` as const;
