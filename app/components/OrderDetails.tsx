import type {ReactNode} from 'react';
import {Link} from 'react-router';
import {Translated, useTranslation} from '@cloudcart/nitrogen';
import {Image, Money} from '@cloudcart/nitrogen-react';
import type {OrderDetailsFragment} from 'storefrontapi.generated';
import {ADDRESS_CARD_FRAGMENT, AddressCard} from '~/components/AddressCard';
import {BuyAgainForm, type BuyAgainTarget} from '~/components/BuyAgainForm';
import {GaranLabel} from '~/components/GaranLabel';
import {DataTable} from '~/components/DataTable';
import {OrderStatus} from '~/components/OrderStatus';
import {ReturnStatus} from '~/components/ReturnStatus';
import {ButtonLink, buttonClass} from '~/components/ui/Button';
import {productPath} from '~/lib/urls';
import {DateText} from '~/components/DateText';

/**
 * One order as its customer sees it: its number, date and status, tracking, lines, totals, addresses, note, returns,
 * and its invoice and proforma — on the signed-in customer's order page and on the page the store's e-mails link
 * (`/account/order/i/{hash}`), which a guest buyer opens too.
 */
export function OrderDetails({
  order,
  heading: Heading = 'h2',
  back,
  buyAgain,
}: {
  order: OrderDetailsFragment;
  /** `h1` on a page of its own; `h2` under the account's own heading. */
  heading?: 'h1' | 'h2';
  /** A way back, above the heading, where the page has one. */
  back?: ReactNode;
  /** How "Buy again" names this order: the page's link, or the signed-in buyer's own order. */
  buyAgain?: BuyAgainTarget;
}) {
  const {t} = useTranslation();
  const {fulfillment, returnEligibility} = order;

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          {back}
          <Heading className={Heading === 'h1' ? 'text-title' : 'text-heading'}>
            {t('account.order.number', {number: order.orderNumber})}
          </Heading>
          <p className="text-small text-muted">
            <Translated message="account.order.placedOn" values={{date: <DateText value={order.processedAt} />}} />
            {order.paymentMethod && (
              <>
                {t('format.separator')}
                {order.paymentMethod}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <OrderStatus order={order} />
          {buyAgain && order.reorderable && <BuyAgainForm target={buyAgain} />}
        </div>
      </div>

      {fulfillment?.trackingNumber && (
        <p className="rounded-card bg-surface p-4 text-small">
          {fulfillment.shippingProvider && <>{fulfillment.shippingProvider}: </>}
          {fulfillment.trackingUrl ? (
            <a href={fulfillment.trackingUrl} target="_blank" rel="noreferrer" className="font-medium inline-link">
              {fulfillment.trackingNumber}
            </a>
          ) : (
            fulfillment.trackingNumber
          )}
        </p>
      )}

      <DataTable
        caption={t('account.order.lines')}
        rows={order.lineItems.nodes}
        rowKey={(line) => line.id}
        columns={[
          {header: t('account.table.product'), cell: (line) => <OrderLineProduct line={line} />},
          {header: t('account.table.quantity'), cell: (line) => line.quantity, align: 'end'},
          {
            header: t('account.table.total'),
            cell: (line) => <Money data={line.discountedTotalPrice} className="font-medium whitespace-nowrap" />,
            align: 'end',
          },
        ]}
      />

      <dl className="ml-auto flex w-full max-w-totals flex-col gap-2 text-small">
        {order.totals.map((row) => (
          <div
            key={`${row.group}-${row.name}`}
            className={`flex justify-between gap-4 ${row.group === 'total' ? 'border-t border-border pt-2 text-h5' : ''}`}
          >
            <dt>{row.name}</dt>
            <dd>{row.priceFormatted}</dd>
          </div>
        ))}
      </dl>

      <OrderDocuments order={order} />

      <div className="grid gap-6 md:grid-cols-2">
        {order.shippingAddress && (
          <AddressCard title={t('account.order.shippingAddress')} address={order.shippingAddress} />
        )}
        {order.billingAddress && (
          <AddressCard title={t('account.order.billingAddress')} address={order.billingAddress} />
        )}
      </div>

      {order.note && <p className="text-small text-muted">{t('account.order.note', {note: order.note})}</p>}

      {order.returns.length > 0 && (
        <div className="flex flex-col gap-2 text-small">
          <h3 className="text-h5">{t('account.nav.returns')}</h3>
          <ul className="flex flex-col gap-1">
            {order.returns.map((item) => (
              <li key={item.reference} className="flex items-center gap-2">
                {/* A document load: no marketing pixel's library runs on the return's private page (B-390). */}
                <Link to={`/withdrawal/${item.reference}`} reloadDocument className="inline-link">
                  {item.reference}
                </Link>
                <ReturnStatus status={item.status} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {returnEligibility.eligible && (
        <p className="flex flex-wrap items-center gap-3 text-small">
          {/* A document load: no marketing pixel's library runs on the return's private form, which the order's number
              is in the address of (B-449). */}
          <ButtonLink to={`/withdrawal?order=${order.orderNumber}`} reloadDocument variant="secondary">
            {t('account.order.returnItems')}
          </ButtonLink>
          {returnEligibility.endsAt && (
            <span className="text-muted">
              <Translated
                message="account.order.returnUntil"
                values={{date: <DateText value={returnEligibility.endsAt} />}}
              />
            </span>
          )}
        </p>
      )}
    </section>
  );
}

/**
 * The order's invoice and proforma, as the platform's order page offers them: each opened in the browser or saved. The
 * links are signed and expire, so they are rendered from the order just read, never kept.
 */
function OrderDocuments({order}: {order: OrderDetailsFragment}) {
  const {t} = useTranslation();
  const documents = [
    order.invoice && {kind: 'invoice' as const, ...order.invoice},
    order.proforma && {kind: 'proforma' as const, ...order.proforma},
  ].filter((document) => !!document);

  if (documents.length === 0) return null;

  return (
    <ul className="flex flex-col gap-3 text-small">
      {documents.map((document) => (
        <li key={document.kind} className="flex flex-wrap items-center gap-3">
          <span className="font-medium">
            {document.number
              ? t(`account.order.${document.kind}.numbered`, {number: document.number})
              : t(`account.order.${document.kind}.title`)}
          </span>
          <a href={document.viewUrl} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>
            {t(`account.order.${document.kind}.view`)}
          </a>
          <a href={document.downloadUrl} className={buttonClass('secondary')}>
            {t(`account.order.${document.kind}.download`)}
          </a>
        </li>
      ))}
    </ul>
  );
}

type OrderLine = OrderDetailsFragment['lineItems']['nodes'][number];

/** An order line's product: its image, its title (a link while the product is on sale) and the options chosen. */
function OrderLineProduct({line}: {line: OrderLine}) {
  const {t} = useTranslation();
  const options = line.variant?.selectedOptions ?? [];

  return (
    <div className="flex min-w-48 items-center gap-3">
      {line.image ? (
        // The line's title is beside it: the picture repeats nothing for a screen reader.
        <Image data={line.image} alt="" aspectRatio="1/1" width={56} className="size-14 rounded-card object-contain" />
      ) : (
        <span className="size-14 shrink-0 rounded-card bg-surface" />
      )}
      <div className="flex flex-col">
        {line.productHandle ? (
          <Link to={productPath(line.productHandle)} className="font-medium">
            {line.title}
          </Link>
        ) : (
          <span className="font-medium">{line.title}</span>
        )}
        {options.length > 0 && (
          <span className="text-small text-muted">
            {options
              .map((option) => t('format.nameValue', {name: option.name, value: option.value}))
              .join(t('format.separator'))}
          </span>
        )}
        <GaranLabel label={line.garanLabel} className="mt-1" />
      </div>
    </div>
  );
}

/** What `OrderDetails` renders, for the query of any page that shows an order. */
export const ORDER_DETAILS_FRAGMENT = `#graphql
  fragment OrderMoney on MoneyV2 {
    amount
    currencyCode
    formatted
  }
  fragment OrderDocumentLinks on OrderDocument {
    number
    viewUrl
    downloadUrl
  }
  fragment OrderDetails on Order {
    id
    orderNumber
    reorderable
    processedAt
    financialStatus
    fulfillmentStatus
    paymentMethod
    note
    totals {
      group
      name
      priceFormatted
    }
    lineItems(first: 100) {
      nodes {
        id
        title
        quantity
        productHandle
        image {
          url
          altText
          width
          height
        }
        variant {
          selectedOptions {
            name
            value
          }
        }
        # What the line bought is guaranteed for, with the ordered variant's model identifier (T-640).
        garanLabel {
          years
          labelImageUrl
          nestedImageUrl
          modelIdentifier
          displayType
          infoUrl
          alt
        }
        discountedTotalPrice {
          ...OrderMoney
        }
      }
    }
    shippingAddress {
      ...AddressCard
    }
    billingAddress {
      ...AddressCard
    }
    fulfillment {
      shippingProvider
      trackingNumber
      trackingUrl
    }
    returnEligibility {
      eligible
      endsAt
    }
    returns {
      reference
      status
    }
    invoice {
      ...OrderDocumentLinks
    }
    proforma {
      ...OrderDocumentLinks
    }
  }
  ${ADDRESS_CARD_FRAGMENT}
` as const;
