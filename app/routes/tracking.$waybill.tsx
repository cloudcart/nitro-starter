import {useLoaderData} from 'react-router';
import {type AnalyticsRouteHandle, useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/tracking.$waybill';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {missingResource} from '~/lib/missing';
import {PARCEL_EVENT_FRAGMENT, ParcelEvents} from '~/components/ParcelEvents';

/** The waybill is the page's key: analytics reports the page with it masked, and the marketing pixels get nothing. */
export const handle = {analytics: {private: true}} satisfies AnalyticsRouteHandle;

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('tracking.title'));

/**
 * /tracking/{waybill} — the tracking page the couriers' links and the shipping e-mails open: the order's number and
 * the courier's events, as the platform's own page shows them. The store's 404 until the order is fulfilled.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  const {parcelTracking: parcel, errors} = await context.storefront.query(PARCEL_TRACKING_QUERY, {
    variables: {waybill: params.waybill},
    // The same for every visitor; a reload within seconds does not ask the courier again.
    cache: context.storefront.CacheShort(),
  });
  if (!parcel) throw missingResource(errors, 'Parcel not found');

  return {parcel};
}

export default function ParcelTracking() {
  const {t} = useTranslation();
  const {parcel} = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto flex max-w-form-page flex-col gap-8 px-gutter py-10 md:px-gutter-md">
      <div className="flex flex-col gap-1">
        <h1 className="text-title">{t('tracking.title')}</h1>
        <p className="text-small text-muted">
          {t('tracking.order', {number: parcel.orderNumber})}
          {t('format.separator')}
          {t('tracking.waybill', {waybill: parcel.waybill})}
        </p>
      </div>

      {parcel.status && (
        <section className="flex flex-col gap-1 rounded-card bg-surface p-4">
          <h2 className="text-small text-muted">{t('tracking.status')}</h2>
          <p className="text-h5">{parcel.status.name}</p>
          {parcel.status.description && <p className="text-small">{parcel.status.description}</p>}
        </section>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-heading">{t('tracking.history')}</h2>
        <ParcelEvents events={parcel.events} />
      </section>
    </div>
  );
}

const PARCEL_TRACKING_QUERY = `#graphql
  query ParcelTracking($waybill: String!) {
    parcelTracking(waybill: $waybill) {
      waybill
      orderNumber
      status {
        ...ParcelEvent
      }
      events {
        ...ParcelEvent
      }
    }
  }
  ${PARCEL_EVENT_FRAGMENT}
` as const;
