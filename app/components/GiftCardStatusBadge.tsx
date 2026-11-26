import {useTranslation} from '@cloudcart/nitrogen';
import type {GiftCardStatus} from '@cloudcart/nitrogen/storefront-api-types';
import {Badge, type BadgeVariant} from '~/components/ui/Badge';

const VARIANTS: Record<GiftCardStatus, BadgeVariant> = {
  ACTIVE: 'success',
  REDEEMED: 'neutral',
  DISABLED: 'plain',
  EXPIRED: 'plain',
};

/** A gift card's state, as the store's own pages badge it: active, redeemed, disabled or expired. */
export function GiftCardStatusBadge({status}: {status: GiftCardStatus}) {
  const {t} = useTranslation();
  return <Badge variant={VARIANTS[status]}>{t(`giftCard.status.${status}`)}</Badge>;
}
