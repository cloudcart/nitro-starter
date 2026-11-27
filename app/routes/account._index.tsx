import {data, Form, useActionData, useOutletContext} from 'react-router';
import type {Route} from './+types/account._index';
import {errorMeta, metaTranslator, privateMeta} from '~/lib/meta';
import type {AccountCustomerQuery} from 'storefrontapi.generated';
import {useTranslation} from '@cloudcart/nitrogen';
import {AccountSection} from '~/components/AccountSection';
import {CheckboxField, Field, type FormError, FormStatus} from '~/components/FormFields';
import {Button} from '~/components/ui/Button';
import {AccountRouteErrorBoundary} from '~/components/RouteError';
import {API_ERROR, formFields, payloadOf, useSubmission} from '~/lib/action';
import {CUSTOMER_USER_ERROR_FRAGMENT} from '~/lib/fragments';
import {ForYou} from '~/components/ForYou';
import {CONFIRM_EMAIL_INTENT, EmailConfirmation} from '~/components/EmailConfirmation';

/** An error shows in the account's column, under its heading, translated (B-201, B-433). */
export const ErrorBoundary = AccountRouteErrorBoundary;

export const meta: Route.MetaFunction = ({error, matches}) =>
  error ? errorMeta(matches) : privateMeta(metaTranslator(matches)('account.nav.profile'));

/** Saves the customer's name, e-mail, phone and marketing choice. */
export async function action({request, context}: Route.ActionArgs) {
  const form = await request.formData();
  const {text} = formFields(form);

  // "Send the link again": the store's own confirmation link, and its message.
  if (form.get('intent') === CONFIRM_EMAIL_INTENT) {
    const sent = payloadOf(
      await context.customerAccount.mutate(CONFIRM_EMAIL_MUTATION),
      'customerEmailConfirmationSend',
    );
    const errors: FormError[] = sent ? sent.customerUserErrors : [API_ERROR];
    return data({
      intent: CONFIRM_EMAIL_INTENT,
      ok: errors.length === 0,
      message: sent?.message ?? errors[0]?.message ?? null,
      errors: [] as FormError[],
      pendingEmail: null,
    });
  }

  const customerUpdate = payloadOf(
    await context.customerAccount.mutate(CUSTOMER_UPDATE_MUTATION, {
      variables: {
        customer: {
          firstName: text('firstName'),
          lastName: text('lastName'),
          email: text('email'),
          phone: text('phone'),
          acceptsMarketing: form.get('acceptsMarketing') === 'on',
        },
      },
    }),
    'customerUpdate',
  );

  const errors: FormError[] = customerUpdate ? customerUpdate.customerUserErrors : [API_ERROR];
  return data({
    intent: 'update',
    ok: errors.length === 0,
    message: null,
    errors,
    // A new address waits for the link the store sent to it; the e-mail stays until it is opened.
    pendingEmail: customerUpdate?.customer?.pendingEmail ?? null,
  });
}

/** /account — the customer's details. */
export default function Profile() {
  const {t} = useTranslation();
  const {customer, unconfirmedRestricted} = useOutletContext<{
    customer: NonNullable<AccountCustomerQuery['customer']>;
    unconfirmedRestricted: boolean;
  }>();
  const result = useActionData<typeof action>();
  const submission = useSubmission();
  const sending = submission?.get('intent') === CONFIRM_EMAIL_INTENT;
  const busy = submission !== null && !sending;
  const updated = result?.intent === 'update' ? result : null;

  return (
    <AccountSection title={t('account.nav.profile')}>
      <EmailConfirmation
        emailConfirmed={customer.emailConfirmed}
        pendingEmail={customer.pendingEmail}
        restricted={unconfirmedRestricted}
        busy={sending}
        result={result?.intent === CONFIRM_EMAIL_INTENT ? result : null}
      />
      <Form method="post" className="mt-6 flex max-w-column flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label={t('form.firstName')}
            name="firstName"
            defaultValue={customer.firstName ?? ''}
            autoComplete="given-name"
            errors={updated?.errors}
          />
          <Field
            label={t('form.lastName')}
            name="lastName"
            defaultValue={customer.lastName ?? ''}
            autoComplete="family-name"
            errors={updated?.errors}
          />
        </div>
        <Field
          label={t('form.email')}
          name="email"
          type="email"
          required
          defaultValue={customer.email ?? ''}
          autoComplete="email"
          errors={updated?.errors}
        />
        <Field
          label={t('form.phone')}
          name="phone"
          type="tel"
          defaultValue={customer.phone ?? ''}
          autoComplete="tel"
          errors={updated?.errors}
        />
        <CheckboxField name="acceptsMarketing" defaultChecked={customer.acceptsMarketing} label={t('form.marketing')} />
        <FormStatus
          message={
            updated?.ok
              ? updated.pendingEmail
                ? t('account.profile.savedConfirm', {email: updated.pendingEmail})
                : t('account.profile.saved')
              : undefined
          }
          errors={updated?.errors}
          fields={['firstName', 'lastName', 'email', 'phone']}
        />
        <Button type="submit" loading={busy} className="self-start">
          {t('form.save')}
        </Button>
      </Form>
      {/* The visitor's products, as their browser knows them (T-679). */}
      <ForYou className="mt-16" />
    </AccountSection>
  );
}

const CUSTOMER_UPDATE_MUTATION = `#graphql
  mutation CustomerUpdate($customerAccessToken: String!, $customer: CustomerUpdateInput!) {
    customerUpdate(customerAccessToken: $customerAccessToken, customer: $customer) {
      # The e-mail as saved: Nitrogen's customerAccount hashes it for the vendors when it changes.
      customer {
        email
        pendingEmail
      }
      customerUserErrors {
        ...CustomerUserErrorFields
      }
    }
  }
  ${CUSTOMER_USER_ERROR_FRAGMENT}
` as const;

const CONFIRM_EMAIL_MUTATION = `#graphql
  mutation CustomerEmailConfirmationSend($customerAccessToken: String!) {
    customerEmailConfirmationSend(customerAccessToken: $customerAccessToken) {
      message
      customerUserErrors {
        ...CustomerUserErrorFields
      }
    }
  }
  ${CUSTOMER_USER_ERROR_FRAGMENT}
` as const;
