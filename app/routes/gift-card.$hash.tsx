import {Link, useLoaderData} from 'react-router';
import {type AnalyticsRouteHandle, useTranslation} from '@cloudcart/nitrogen';
import {Money} from '@cloudcart/nitrogen-react';
import type {Route} from './+types/gift-card.$hash';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {missingResource} from '~/lib/missing';
import {DateText} from '~/components/DateText';
import {GiftCardStatusBadge} from '~/components/GiftCardStatusBadge';
import {ButtonLink} from '~/components/ui/Button';
import {giftCardPdfPath, giftCardRedeemPath} from '~/lib/urls';

/** The hash is a key: analytics reports the page with it masked, and the marketing pixels get nothing (B-390). */
export const handle = {analytics: {private: true}} satisfies AnalyticsRouteHandle;

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('giftCard.title'));

/**
 * /gift-card/{hash} — one gift card, as the store's page shows it to whoever holds its link: the value, the code, its
 * state and validity, the buyer's message, a QR to redeem it from a phone, and its PDF. No sign-in: the key is the
 * link's.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  // The card's code is a bearer key: no cache keeps the answer.
  context.personal.mark('a gift card by its link');
  const {giftCardByHash: card, errors} = await context.storefront.query(GIFT_CARD_QUERY, {
    variables: {hash: params.hash},
    cache: context.storefront.CacheNone(),
  });
  if (!card) throw missingResource(errors, 'Gift card not found');

  return {card, hash: params.hash};
}

export default function GiftCardPage() {
  const {t} = useTranslation();
  const {card, hash} = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto flex max-w-form-page flex-col gap-6 px-gutter py-10 md:px-gutter-md">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-title">{t('giftCard.title')}</h1>
        <GiftCardStatusBadge status={card.status} />
      </div>
      <div className="flex flex-col gap-4 rounded-card bg-surface p-6">
        <Money data={card.amount} className="text-title" />
        {card.code && (
          <p>
            <span className="block text-small text-muted">{t('giftCard.code')}</span>
            <span className="font-mono text-heading select-all">{card.code}</span>
          </p>
        )}
        <p className="text-small text-muted">
          {card.expiresAt ? (
            <>
              {t('giftCard.validUntil')} <DateText value={card.expiresAt} />
            </>
          ) : (
            t('giftCard.noExpiry')
          )}
        </p>
        {card.recipientName && <p>{t('giftCard.for', {name: card.recipientName})}</p>}
        {card.message && <p className="whitespace-pre-line">{card.message}</p>}
      </div>
      {card.redeemQrCode && (
        <figure className="flex flex-col items-center gap-2">
          <img src={card.redeemQrCode} alt="" width={220} height={220} className="size-56" />
          <figcaption className="text-small text-muted">{t('giftCard.scanToRedeem')}</figcaption>
        </figure>
      )}
      <div className="flex flex-wrap gap-3">
        {card.redeemable && <ButtonLink to={giftCardRedeemPath(hash)}>{t('giftCard.redeemNow')}</ButtonLink>}
        <ButtonLink to={giftCardPdfPath(hash)} reloadDocument variant="secondary">
          {t('giftCard.pdf')}
        </ButtonLink>
        <Link to="/" className="self-center inline-link">
          {t('giftCard.toStore')}
        </Link>
      </div>
    </div>
  );
}

const GIFT_CARD_QUERY = `#graphql
  query GiftCardByHash($hash: String!) {
    giftCardByHash(hash: $hash) {
      amount {
        amount
        currencyCode
        formatted
      }
      code
      status
      redeemable
      expiresAt
      recipientName
      message
      redeemQrCode
    }
  }
` as const;
