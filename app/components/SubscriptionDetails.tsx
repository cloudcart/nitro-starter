import type {ReactNode} from 'react';
import {useTranslation} from '@cloudcart/nitrogen';
import {Image, Money} from '@cloudcart/nitrogen-react';
import type {SubscriptionDetailsFragment} from 'storefrontapi.generated';
import {ADDRESS_CARD_FRAGMENT, AddressCard} from '~/components/AddressCard';
import {Badge} from '~/components/ui/Badge';
import {DateText} from '~/components/DateText';

/**
 * A subscription contract as its customer sees it: its status, plan and next dates, what each charge comes to, the
 * products, where they go and the card they are charged to, and the deliveries so far and to come.
 */
export function SubscriptionDetails({
  subscription,
  back,
  actions,
}: {
  subscription: SubscriptionDetailsFragment;
  /** A way back, above the heading. */
  back?: ReactNode;
  /** What the customer may do to it, under the summary. */
  actions?: ReactNode;
}) {
  const {t} = useTranslation();
  const {payment, address} = subscription;

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          {back}
          <h1 className="text-title">{t('account.subscription.title', {reference: subscription.reference})}</h1>
          <p className="text-small text-muted">
            {subscription.planName}
            {t('format.separator')}
            {subscription.planLabel}
          </p>
        </div>
        <Badge variant={subscription.status === 'ACTIVE' ? 'success' : 'neutral'}>
          {t(`account.subscription.status.${subscription.status}`)}
        </Badge>
      </div>

      <dl className="grid gap-4 rounded-card bg-surface p-4 text-small md:grid-cols-3">
        <Fact label={t('account.subscription.recurringTotal')}>
          <Money data={subscription.recurringTotal} className="font-medium" />
        </Fact>
        {subscription.nextBillingDate && (
          <Fact label={t('account.subscription.nextBilling')}>
            <DateText value={subscription.nextBillingDate} />
          </Fact>
        )}
        {subscription.nextDeliveryDate && (
          <Fact label={t('account.subscription.nextDelivery')}>
            <DateText value={subscription.nextDeliveryDate} />
          </Fact>
        )}
      </dl>

      {actions}

      <div className="flex flex-col gap-3">
        <h2 className="text-heading">{t('account.subscription.lines')}</h2>
        <ul className="flex flex-col gap-3">
          {subscription.lines.map((line) => (
            <li key={line.id} className="flex items-center gap-3">
              <SubscriptionLineThumbnail url={line.imageUrl ?? null} />
              <SubscriptionLineTitle title={line.title} variantTitle={line.variantTitle ?? null} />
              <span className="text-small whitespace-nowrap text-muted">× {line.quantity}</span>
              <Money data={line.unitPrice} className="font-medium whitespace-nowrap" />
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {address && <AddressCard title={t('account.subscription.address')} address={address} />}
        {payment && (
          <div className="flex flex-col gap-1 text-small">
            <h3 className="font-medium">{t('account.subscription.payment')}</h3>
            <p>
              {payment.lastFour
                ? t('account.subscription.cardEnding', {
                    brand: payment.brand ?? payment.provider,
                    lastFour: payment.lastFour,
                  })
                : (payment.brand ?? payment.provider)}
            </p>
          </div>
        )}
      </div>

      {subscription.schedule.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="text-heading">{t('account.subscription.schedule')}</h2>
          <ol className="flex flex-col gap-2 text-small">
            {subscription.schedule.map((cycle) => (
              <li key={cycle.cycleIndex} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {cycle.deliveryDate ? <DateText value={cycle.deliveryDate} /> : null}
                  {cycle.orderNumber && (
                    <span className="text-muted">
                      {t('format.separator')}
                      {cycle.orderNumber}
                    </span>
                  )}
                </span>
                <Badge variant={cycle.status === 'DELIVERED' || cycle.status === 'BILLED' ? 'success' : 'neutral'}>
                  {t(`account.subscription.cycle.${cycle.status}`)}
                </Badge>
              </li>
            ))}
          </ol>
        </div>
      )}

      {subscription.orderNumber && (
        <p className="text-small text-muted">
          {t('account.subscription.startedWith', {number: subscription.orderNumber})}
        </p>
      )}
    </section>
  );
}

/** A product's picture in a subscription's list, or an empty square of the same size. */
export function SubscriptionLineThumbnail({url}: {url: string | null}) {
  // The product's title is beside it: the picture repeats nothing for a screen reader.
  return url ? (
    <Image data={{url}} alt="" aspectRatio="1/1" width={56} className="size-14 rounded-card object-contain" />
  ) : (
    <span className="size-14 shrink-0 rounded-card bg-surface" />
  );
}

/** A product's title in a subscription's list, with its variant's under it. */
export function SubscriptionLineTitle({title, variantTitle}: {title: string; variantTitle: string | null}) {
  return (
    <div className="flex min-w-0 flex-1 basis-40 flex-col">
      <span className="font-medium">{title}</span>
      {variantTitle && <span className="text-small text-muted">{variantTitle}</span>}
    </div>
  );
}

function Fact({label, children}: {label: string; children: ReactNode}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** What `SubscriptionDetails` renders, and the actions the customer may take on it. */
export const SUBSCRIPTION_DETAILS_FRAGMENT = `#graphql
  fragment SubscriptionDetails on CustomerSubscription {
    id
    reference
    status
    planName
    planLabel
    nextBillingDate
    nextDeliveryDate
    recurringTotal {
      amount
      currencyCode
      formatted
    }
    lines {
      id
      variantId
      title
      variantTitle
      quantity
      imageUrl
      unitPrice {
        amount
        currencyCode
        formatted
      }
    }
    address {
      ...AddressCard
    }
    payment {
      provider
      brand
      lastFour
    }
    schedule {
      cycleIndex
      status
      deliveryDate
      orderNumber
    }
    orderNumber
    allowedActions
    productsEditableUntil
  }
  ${ADDRESS_CARD_FRAGMENT}
` as const;
