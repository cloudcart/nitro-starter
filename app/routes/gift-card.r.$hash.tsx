import type {Route} from './+types/gift-card.r.$hash';
import {redirect} from 'react-router';
import {keepPendingGiftCard, redeemGiftCard, toWallet} from '~/lib/gift-cards.server';
import {signInPath} from '~/lib/urls';

/**
 * /gift-card/r/{hash} — a gift card redeemed by its link, as the recipient's e-mail and the card's QR open it: into the
 * signed-in customer's wallet, then the wallet says what happened. A guest signs in first and the card is redeemed
 * after (`/gift-card/r`); its key waits in the session, never in the sign-in's address. Opening it again only says the
 * card is redeemed already.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  context.personal.mark('a gift card by its link');
  if (!(await context.customerAccount.isLoggedIn())) {
    keepPendingGiftCard(context, params.hash);
    throw redirect(signInPath('/gift-card/r'));
  }

  await redeemGiftCard(context, {hash: params.hash});
  throw toWallet();
}
