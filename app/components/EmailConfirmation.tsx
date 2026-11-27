import {Form} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import {Button} from '~/components/ui/Button';

/** The form intent that sends the confirmation link again. */
export const CONFIRM_EMAIL_INTENT = 'confirmEmail';

/**
 * The account's e-mail waiting for confirmation, as the store's own account shows it: a new address waiting for the
 * link sent to it, or an address the store needs confirmed before its checkout; with "Send the link again". Nothing
 * when there is nothing to confirm.
 */
export function EmailConfirmation({
  emailConfirmed,
  pendingEmail,
  restricted,
  busy,
  result,
}: {
  emailConfirmed: boolean;
  /** A new address waiting for its link (`Customer.pendingEmail`). */
  pendingEmail?: string | null;
  /** The store keeps unconfirmed accounts from its checkout (`CheckoutSettings.registration.unconfirmedAccountsRestricted`). */
  restricted: boolean;
  busy: boolean;
  /** What the store answered the last "send again": its message, or why it refused. */
  result?: {ok: boolean; message?: string | null} | null;
}) {
  const {t} = useTranslation();
  if (!pendingEmail && (emailConfirmed || !restricted)) return null;

  return (
    <div role="status" className="flex max-w-column flex-col items-start gap-3 rounded-card bg-warning/10 p-4">
      <p>
        {pendingEmail
          ? t('account.emailConfirmation.pending', {email: pendingEmail})
          : t('account.emailConfirmation.unconfirmed')}
      </p>
      <Form method="post">
        <input type="hidden" name="intent" value={CONFIRM_EMAIL_INTENT} />
        <Button type="submit" variant="secondary" loading={busy}>
          {t('account.emailConfirmation.send')}
        </Button>
      </Form>
      {result?.message && <p className={result.ok ? 'text-success' : 'text-error'}>{result.message}</p>}
    </div>
  );
}
