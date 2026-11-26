import {useTranslation} from '@cloudcart/nitrogen';
import type {ParcelEventFragment} from 'storefrontapi.generated';
import {DateText} from '~/components/DateText';

/** A parcel's way as the courier reports it: each event with its time, the newest first. */
export function ParcelEvents({events}: {events: ParcelEventFragment[]}) {
  const {t} = useTranslation();

  if (events.length === 0) return <p className="text-muted">{t('tracking.none')}</p>;

  return (
    <ol className="flex flex-col gap-4">
      {[...events].reverse().map((event) => (
        <li
          key={`${event.occurredAt ?? ''}|${event.name}|${event.description ?? ''}`}
          className="flex flex-col gap-1 border-l-2 border-border pl-4"
        >
          <span className="font-medium">{event.name}</span>
          {event.description && <span className="text-small text-muted">{event.description}</span>}
          {event.occurredAt && (
            <DateText
              value={event.occurredAt}
              options={{dateStyle: 'medium', timeStyle: 'short'}}
              className="text-small text-muted"
            />
          )}
        </li>
      ))}
    </ol>
  );
}

/** What `ParcelEvents` renders of each event. */
export const PARCEL_EVENT_FRAGMENT = `#graphql
  fragment ParcelEvent on ParcelTrackingEvent {
    name
    description
    occurredAt
  }
` as const;
