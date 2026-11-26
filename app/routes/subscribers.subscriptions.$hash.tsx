import {data, useActionData, useLoaderData} from 'react-router';
import {type AnalyticsRouteHandle, getVisitorIdFromCookieHeader, useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/subscribers.subscriptions.$hash';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {SubscriberChannelsForm} from '~/components/SubscriberChannelsForm';
import type {FormError} from '~/components/FormFields';
import {FORM_USER_ERROR_FRAGMENT} from '~/lib/fragments';
import {API_ERROR, payloadOf} from '~/lib/action';
import {missingResource} from '~/lib/missing';

// A page that throws is titled by the root's `meta`.
/** The hash is a key: analytics reports the page with it masked, and the marketing pixels get nothing (B-390). */
export const handle = {analytics: {private: true}} satisfies AnalyticsRouteHandle;

export const meta: Route.MetaFunction = ({data: page, matches}) =>
  page ? privateMeta(metaTranslator(matches)('subscriber.channels.title')) : [];

/**
 * /subscribers/subscriptions/{hash} — the page of the unsubscribe link in the store's campaign e-mails: the
 * subscriber's channels, each turned on or off. Needs no sign-in: the hash is the key, as on the platform's own page.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  // The subscriber's own addresses: no cache keeps the answer.
  context.personal.mark('a subscriber by the unsubscribe link');
  const {subscriberSubscriptions, errors} = await context.storefront.query(SUBSCRIPTIONS_QUERY, {
    variables: {hash: params.hash},
    cache: context.storefront.CacheNone(),
  });
  if (!subscriberSubscriptions) throw missingResource(errors, 'Not found');

  return subscriberSubscriptions;
}

export async function action({params, request, context}: Route.ActionArgs) {
  const form = await request.formData();
  const payload = payloadOf(
    await context.storefront.mutate(SUBSCRIPTIONS_UPDATE_MUTATION, {
      variables: {
        hash: params.hash,
        subscribedChannelIds: form.getAll('channel').map(String),
        visitorId: getVisitorIdFromCookieHeader(request.headers.get('cookie')),
      },
    }),
    'subscriberSubscriptionsUpdate',
  );

  const errors: FormError[] = payload ? payload.userErrors : [API_ERROR];
  return data({ok: errors.length === 0, errors});
}

export default function SubscriberSubscriptions() {
  const {t} = useTranslation();
  const {name, channels} = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();

  return (
    <div className="mx-auto flex max-w-form-page flex-col gap-6 px-gutter py-10 md:px-gutter-md">
      <div className="flex flex-col gap-2">
        <h1 className="text-title">{t('subscriber.channels.title')}</h1>
        {name && <p className="text-small text-muted">{name}</p>}
      </div>
      {channels.length > 0 ? (
        <SubscriberChannelsForm channels={channels} result={result} />
      ) : (
        <p className="text-small text-muted">{t('subscriber.channels.none')}</p>
      )}
    </div>
  );
}

const SUBSCRIPTIONS_QUERY = `#graphql
  query SubscriberSubscriptions($hash: String!) {
    subscriberSubscriptions(hash: $hash) {
      name
      channels {
        id
        label
        current
        subscribed
      }
    }
  }
` as const;

const SUBSCRIPTIONS_UPDATE_MUTATION = `#graphql
  mutation SubscriberSubscriptionsUpdate($hash: String!, $subscribedChannelIds: [ID!]!, $visitorId: String) {
    subscriberSubscriptionsUpdate(hash: $hash, subscribedChannelIds: $subscribedChannelIds, visitorId: $visitorId) {
      userErrors {
        ...FormUserErrorFields
      }
    }
  }
  ${FORM_USER_ERROR_FRAGMENT}
` as const;
