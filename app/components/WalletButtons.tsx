import {useState} from 'react';
import {useRouteLoaderData} from 'react-router';
import {
  type CloudCartPayExpressCartRules,
  type CloudCartPayExpressMerchandise,
  type CloudCartPayExpressProductRules,
  useTranslation,
} from '@cloudcart/nitrogen';
import {CloudCartPayExpress} from '@cloudcart/nitrogen-react';
import {ConsentLabel} from '~/components/FormFields';
import {GaranNotice} from '~/components/GaranNotice';
import type {MoneyV2} from '@cloudcart/nitrogen/storefront-api-types';
import type {RootLoader} from '~/root';

/** Loads Paypercut's script in the browser only (`paypercut.client`); one function, so the buttons are drawn once. */
const loadPaypercut = () => import('~/lib/paypercut.client').then((sdk) => sdk.Paypercut);

/**
 * CloudCart Pay's Apple Pay and Google Pay buttons under the add to cart, as the store's own product page shows them,
 * and under the cart's checkout for the whole cart (T-622): as the merchant set them up (the root's
 * `cloudCartPayExpress`), for what the form or the cart holds now. The store's refusal — a customization left out, no
 * courier for the address, a declined card — shows under them (T-619). When the merchant wants the order's consents
 * first (DIN-7589), a tap shows them under the buttons, as the store's own page does, and the buttons pay once the
 * required ones are ticked.
 */
export function WalletButtons({
  rules,
  signedIn,
  merchandise,
  amount,
}: {
  /** `product.cloudCartPayExpress`, or `cart.cloudCartPayExpress`. */
  rules: CloudCartPayExpressProductRules | CloudCartPayExpressCartRules | null | undefined;
  signedIn: boolean;
  /** The line or bundle the form holds, null while the buyer must still choose; `{cart: true}` in the cart. */
  merchandise: CloudCartPayExpressMerchandise | null;
  /** The price the page shows: the product's, or the cart's total. */
  amount: Pick<MoneyV2, 'amount' | 'currencyCode'>;
}) {
  const {t} = useTranslation();
  const root = useRouteLoaderData<RootLoader>('root');
  const [error, setError] = useState<string | null>(null);
  const [paid, setPaid] = useState(false);
  const consentsIntro = t('product.wallet.consentsIntro');

  return (
    <>
      <CloudCartPayExpress
        settings={root?.cloudCartPayExpress}
        rules={rules}
        signedIn={signedIn}
        merchandise={merchandise}
        amount={amount}
        loadPaypercut={loadPaypercut}
        labels={{
          subtotal: t('product.wallet.subtotal'),
          shipping: t('product.wallet.shipping'),
          consentsIntro,
        }}
        consents={root?.cloudCartPayExpressConsents}
        // In a span: the label lays its box and its text out side by side, and the text must stay one run of words.
        renderConsent={(consent) => (
          <span>
            <ConsentLabel consent={consent} />
          </span>
        )}
        locale={root?.header.localization.language.isoCode.toLowerCase()}
        onError={(message) => setError(message ?? t('product.wallet.error'))}
        onProcessing={() => {
          setError(null);
          setPaid(true);
        }}
        classNames={{
          // Paypercut draws both wallets' buttons in its own frame, side by side or stacked as the merchant chose:
          // their corners and height come from these properties, the theme's buttons' (`rounded-button`, and
          // `buttonClass`'s `h-11`).
          root: 'flex flex-col [--cc-cloudcart-pay-express-button-height:--spacing(11)] [--cc-cloudcart-pay-express-button-radius:var(--radius-button)]',
          wallet: 'relative min-w-0',
          // The consents, as the order forms' checkboxes (`ConsentCheckboxes`).
          consents: 'flex flex-col gap-2',
          consentsIntro: 'text-small',
          consent:
            'flex items-start gap-2 [&>input]:mt-0.5 [&>input]:size-4 [&>input]:shrink-0 [&>input]:cursor-pointer [&>input]:accent-accent',
        }}
      />
      {/* These buttons pay on the spot, without the store's checkout and its notice (T-640). */}
      <GaranNotice />
      {error && !paid && (
        // A tap before the consents are ticked says why the buttons wait: the line over the consents already shows it,
        // so it is only read out.
        <p role="alert" className={error === consentsIntro ? 'sr-only' : 'text-small text-error'}>
          {error}
        </p>
      )}
      {paid && (
        <p role="status" className="text-small text-muted">
          {t('product.wallet.processing')}
        </p>
      )}
    </>
  );
}
