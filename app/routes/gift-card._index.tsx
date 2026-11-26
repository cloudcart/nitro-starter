import {data, Link, redirect, useActionData, useLoaderData} from 'react-router';
import {type AnalyticsRouteHandle, useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/gift-card._index';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {GiftCardRedeemForm} from '~/components/GiftCardRedeemForm';
import {FormStatus} from '~/components/FormFields';
import {missingResource} from '~/lib/missing';
import {formFields} from '~/lib/action';
import {redeemGiftCard, toWallet} from '~/lib/gift-cards.server';
import {signInPath} from '~/lib/urls';

export const handle = {analytics: {private: true}} satisfies AnalyticsRouteHandle;

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('giftCard.redeem.title'));

/**
 * /gift-card — redeem a gift card's code into the wallet, where the recipient's e-mail for several cards sends them.
 * The store sells its gift cards on its own pages: this storefront only redeems. A guest signs in first; the page
 * exists while the store runs the Gift Card app.
 */
export async function loader({context}: Route.LoaderArgs) {
  context.personal.mark('a gift card form for the signed-in customer');
  const {shop, errors} = await context.storefront.query(GIFT_CARD_SETTINGS_QUERY, {
    cache: context.storefront.CacheNone(),
  });
  if (!shop?.giftCards) throw missingResource(errors, 'Gift cards not found');

  return {signedIn: await context.customerAccount.isLoggedIn()};
}

export async function action({request, context}: Route.ActionArgs) {
  if (!(await context.customerAccount.isLoggedIn())) throw redirect(signInPath('/gift-card'));

  const notice = await redeemGiftCard(context, {code: formFields(await request.formData()).text('code')});
  // Redeemed: the wallet shows the credit and what the store said. Refused: the form says why, with the code kept.
  if (notice.ok) throw toWallet();
  return data({errors: notice.errors});
}

export default function GiftCardRedeemPage() {
  const {t} = useTranslation();
  const {signedIn} = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();

  return (
    <div className="mx-auto flex max-w-form-page flex-col gap-6 px-gutter py-10 md:px-gutter-md">
      <h1 className="text-title">{t('giftCard.redeem.title')}</h1>
      <p className="text-muted">{t('giftCard.redeem.intro')}</p>
      {signedIn ? (
        <>
          <FormStatus errors={result?.errors} fields={['code']} />
          <GiftCardRedeemForm errors={result?.errors} />
        </>
      ) : (
        <p>
          <Link to={signInPath('/gift-card')} className="inline-link">
            {t('giftCard.redeem.signIn')}
          </Link>
        </p>
      )}
    </div>
  );
}

const GIFT_CARD_SETTINGS_QUERY = `#graphql
  query GiftCardSettings {
    shop {
      giftCards {
        redeemOnPage
      }
    }
  }
` as const;
