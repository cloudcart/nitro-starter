import {redirect} from 'react-router';
import type {Route} from './+types/gift-card.pdf.$hash';
import {missingResource} from '~/lib/missing';

/**
 * /gift-card/pdf/{hash} — a gift card's PDF, as the store's e-mails and account page link it: a redirect to the PDF the
 * platform makes, over a signed URL that expires, or the store's 404.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  context.personal.mark('a gift card by its link');
  const {giftCardByHash: card, errors} = await context.storefront.query(GIFT_CARD_PDF_QUERY, {
    variables: {hash: params.hash},
    cache: context.storefront.CacheNone(),
  });
  if (!card) throw missingResource(errors, 'Gift card not found');

  return redirect(card.pdf.viewUrl);
}

const GIFT_CARD_PDF_QUERY = `#graphql
  query GiftCardPdf($hash: String!) {
    giftCardByHash(hash: $hash) {
      pdf {
        viewUrl
      }
    }
  }
` as const;
