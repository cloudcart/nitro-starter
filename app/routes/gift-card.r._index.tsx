import type {Route} from './+types/gift-card.r._index';
import {redeemGiftCard, takePendingGiftCard, toWallet} from '~/lib/gift-cards.server';

/** /gift-card/r — where the sign-in returns a guest who opened a gift card's link: the card kept for them is redeemed. */
export async function loader({context}: Route.LoaderArgs) {
  context.personal.mark('a gift card for the signed-in customer');
  await context.customerAccount.handleAuthStatus();

  const hash = takePendingGiftCard(context);
  if (hash) await redeemGiftCard(context, {hash});
  throw toWallet();
}
