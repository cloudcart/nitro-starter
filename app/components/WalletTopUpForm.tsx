import {useState} from 'react';
import {Form} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import {Money} from '@cloudcart/nitrogen-react';
import type {WalletTopUpFieldsFragment} from 'storefrontapi.generated';
import {Field, type FormError, FormStatus, RadioField} from '~/components/FormFields';
import {Button} from '~/components/ui/Button';
import {useSubmission} from '~/lib/action';

/** The choice that stands for an amount of the customer's own. */
export const CUSTOM_TOP_UP = 'custom';

/**
 * "Top up the wallet", as the store's account page offers it: one of the store's amounts, or an amount of one's own
 * when the store allows it, within its limits. The wallet page's action asks the store for its checkout and sends the
 * customer there; the store credits the wallet once the order is paid. Works without JavaScript: the field for one's
 * own amount is then always shown, and is read only when its choice is picked.
 */
export function WalletTopUpForm({topUp, errors}: {topUp: WalletTopUpFieldsFragment; errors?: FormError[]}) {
  const {t} = useTranslation();
  const sending = useSubmission()?.get('intent') === 'topUp';
  const [choice, setChoice] = useState(topUp.amounts[0]?.id ?? CUSTOM_TOP_UP);

  return (
    <Form method="post" className="flex flex-col gap-4">
      <input type="hidden" name="intent" value="topUp" />
      <p className="text-small text-muted">{t('account.wallet.topUpHint')}</p>
      <fieldset className="flex flex-wrap gap-x-6 gap-y-3">
        <legend className="sr-only">{t('account.wallet.topUp')}</legend>
        {topUp.amounts.map((amount) => (
          <RadioField
            key={amount.id}
            name="amountId"
            value={amount.id}
            checked={choice === amount.id}
            onChange={() => setChoice(amount.id)}
            label={<Money data={amount.amount} as="span" className="font-medium" />}
          />
        ))}
        {topUp.customAmount && (
          <RadioField
            name="amountId"
            value={CUSTOM_TOP_UP}
            checked={choice === CUSTOM_TOP_UP}
            onChange={() => setChoice(CUSTOM_TOP_UP)}
            label={t('account.wallet.customAmount')}
          />
        )}
      </fieldset>
      {topUp.customAmount && (
        <div className={choice === CUSTOM_TOP_UP ? 'flex flex-col gap-1' : 'hidden'}>
          <Field
            label={t('account.wallet.customAmount')}
            name="customAmount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min={topUp.minimum?.amount}
            max={topUp.maximum?.amount}
            errors={errors}
          />
          {(topUp.minimum || topUp.maximum) && (
            <p className="text-small text-muted">
              {topUp.minimum && (
                <>
                  {t('account.wallet.topUpMinimum')} <Money data={topUp.minimum} as="span" />{' '}
                </>
              )}
              {topUp.maximum && (
                <>
                  {t('account.wallet.topUpMaximum')} <Money data={topUp.maximum} as="span" />
                </>
              )}
            </p>
          )}
        </div>
      )}
      {errors && <FormStatus errors={errors} fields={['customAmount']} />}
      <Button type="submit" aria-busy={sending || undefined} className="busy self-start">
        {t('account.wallet.topUpSubmit')}
      </Button>
    </Form>
  );
}

/** The top-up's fields the form reads (`CustomerWallet.topUp`). */
export const WALLET_TOP_UP_FRAGMENT = `#graphql
  fragment WalletTopUpFields on WalletTopUp {
    amounts {
      id
      amount {
        amount
        currencyCode
        formatted
      }
    }
    customAmount
    minimum {
      amount
      currencyCode
      formatted
    }
    maximum {
      amount
      currencyCode
      formatted
    }
  }
` as const;
