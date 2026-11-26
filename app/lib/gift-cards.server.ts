import {redirect} from 'react-router';
import type {Route} from '../+types/root';
import type {FormError} from '~/components/FormFields';
import {API_ERROR, payloadOf} from '~/lib/action';

/** The session key of a gift card link a guest opened, redeemed once they have signed in (never in an address). */
const PENDING_KEY = 'pendingGiftCard';
/** The session key of what redeeming said, shown once by the wallet. */
const NOTICE_KEY = 'walletNotice';

export type WalletNotice = {ok: boolean; errors: FormError[]};

type Context = Pick<Route.LoaderArgs, 'context'>['context'];

/**
 * Redeems a gift card into the signed-in customer's wallet — by its link's key or a typed code — with the store's
 * own rules (`giftCardRedeem`), and keeps what it said for the wallet page.
 */
export async function redeemGiftCard(context: Context, card: {hash: string} | {code: string}): Promise<WalletNotice> {
  const payload = payloadOf(
    await context.customerAccount.mutate(GIFT_CARD_REDEEM_MUTATION, {
      variables: 'hash' in card ? {hash: card.hash, code: null} : {code: card.code, hash: null},
    }),
    'giftCardRedeem',
  );
  const notice: WalletNotice = payload
    ? {ok: payload.customerUserErrors.length === 0, errors: payload.customerUserErrors}
    : {ok: false, errors: [API_ERROR]};
  context.session.set(NOTICE_KEY, notice);
  return notice;
}

/** What the last redeeming said, once. */
export function takeWalletNotice(context: Context): WalletNotice | null {
  const notice = context.session.get(NOTICE_KEY) as WalletNotice | undefined;
  if (notice) context.session.unset(NOTICE_KEY);
  return notice ?? null;
}

/** A guest's gift card link: kept in the session while they sign in, so its key is never in the sign-in's address. */
export function keepPendingGiftCard(context: Context, hash: string) {
  context.session.set(PENDING_KEY, hash);
}

/** The gift card link a guest opened before signing in, once. */
export function takePendingGiftCard(context: Context): string | null {
  const hash = context.session.get(PENDING_KEY);
  if (hash) context.session.unset(PENDING_KEY);
  return typeof hash === 'string' ? hash : null;
}

/** After redeeming, the wallet, which shows what it said. */
export const toWallet = () => redirect('/account/wallet');

const GIFT_CARD_REDEEM_MUTATION = `#graphql
  mutation GiftCardRedeem($customerAccessToken: String!, $code: String, $hash: String) {
    giftCardRedeem(customerAccessToken: $customerAccessToken, code: $code, hash: $hash) {
      giftCard {
        id
      }
      customerUserErrors {
        field
        message
        code
      }
    }
  }
` as const;
