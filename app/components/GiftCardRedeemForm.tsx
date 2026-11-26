import {Form} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import {Field, type FormError} from '~/components/FormFields';
import {Button} from '~/components/ui/Button';
import {useSubmission} from '~/lib/action';

/** The action every redeem form posts to: the gift card page's. */
export const GIFT_CARD_REDEEM_ACTION = '/gift-card?index';

/**
 * "Redeem a gift card": the code the customer was given, put into their wallet by the store's own rules. Posts to the
 * gift card page's action, which lands on the wallet with what the store said.
 */
export function GiftCardRedeemForm({errors}: {errors?: FormError[]}) {
  const {t} = useTranslation();
  const sending = useSubmission(GIFT_CARD_REDEEM_ACTION) !== null;

  return (
    <Form method="post" action={GIFT_CARD_REDEEM_ACTION} className="flex flex-col gap-3 md:flex-row md:items-end">
      <Field
        label={t('giftCard.redeem.code')}
        name="code"
        required
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        errors={errors}
        className="grow"
      />
      <Button type="submit" aria-busy={sending || undefined} className="busy shrink-0">
        {t('giftCard.redeem.submit')}
      </Button>
    </Form>
  );
}
