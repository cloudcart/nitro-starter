import {data, Form, Link, useActionData, useLoaderData} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import type {CustomerSubscriptionAction} from '@cloudcart/nitrogen/storefront-api-types';
import type {Route} from './+types/account.subscriptions.$reference';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {missingResource} from '~/lib/missing';
import {API_ERROR, formFields, integerOf, payloadOf, useSubmission} from '~/lib/action';
import {CUSTOMER_USER_ERROR_FRAGMENT} from '~/lib/fragments';
import {Field, FormStatus, TextArea, type FormError} from '~/components/FormFields';
import {SUBSCRIPTION_DETAILS_FRAGMENT, SubscriptionDetails} from '~/components/SubscriptionDetails';
import {SubscriptionProductsEditor} from '~/components/SubscriptionProductsEditor';
import {Button} from '~/components/ui/Button';

export const meta: Route.MetaFunction = ({data, matches}) =>
  privateMeta(
    data
      ? metaTranslator(matches)('account.subscription.title', {reference: data.subscription.reference})
      : metaTranslator(matches)('account.nav.label'),
  );

/**
 * /account/subscriptions/{reference} — one of the customer's subscriptions, which the store's subscription e-mails
 * link, with what the customer may do to it now. The store's 404 for a contract that is not theirs.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  const {customer, errors} = await context.customerAccount.query(SUBSCRIPTION_QUERY, {
    variables: {id: params.reference},
  });
  const subscription = customer?.subscription;
  if (!subscription) throw missingResource(errors, 'Subscription not found');

  return {subscription};
}

type ActionResult = {ok: boolean; errors: FormError[]};

/** One of the actions `allowedActions` offers; sf refuses any other. */
export async function action({params, request, context}: Route.ActionArgs) {
  const {customerAccount} = context;
  const form = await request.formData();
  const {text, optional} = formFields(form);
  const id = params.reference;
  const answer = (payload: {customerUserErrors: FormError[]} | null) =>
    data<ActionResult>(
      payload
        ? {ok: payload.customerUserErrors.length === 0, errors: payload.customerUserErrors}
        : {ok: false, errors: [API_ERROR]},
    );

  switch (text('intent') as CustomerSubscriptionAction) {
    case 'SKIP':
      return answer(
        payloadOf(await customerAccount.mutate(SKIP_MUTATION, {variables: {id}}), 'customerSubscriptionSkip'),
      );
    case 'PAUSE':
      return answer(
        payloadOf(await customerAccount.mutate(PAUSE_MUTATION, {variables: {id}}), 'customerSubscriptionPause'),
      );
    case 'RESUME':
      return answer(
        payloadOf(await customerAccount.mutate(RESUME_MUTATION, {variables: {id}}), 'customerSubscriptionResume'),
      );
    case 'RESCHEDULE':
      return answer(
        payloadOf(
          await customerAccount.mutate(RESCHEDULE_MUTATION, {variables: {id, date: text('date')}}),
          'customerSubscriptionReschedule',
        ),
      );
    case 'CHANGE_PRODUCTS':
      return answer(
        payloadOf(
          await customerAccount.mutate(LINES_UPDATE_MUTATION, {variables: {id, lines: linesOf(form)}}),
          'customerSubscriptionLinesUpdate',
        ),
      );
    case 'CANCEL':
      return answer(
        payloadOf(
          await customerAccount.mutate(CANCEL_MUTATION, {variables: {id, reason: optional('reason')}}),
          'customerSubscriptionCancel',
        ),
      );
    default:
      throw new Response('Unknown action', {status: 400});
  }
}

/**
 * The product editor's list: a `variantId` and a `quantity` per line, in order. A quantity that is not a whole number
 * is sent as 0 — the API's "remove" — rather than refusing the whole list as a variable it cannot take (B-202).
 */
function linesOf(form: FormData) {
  const quantities = form.getAll('quantity');
  return form.getAll('variantId').map((variantId, index) => ({
    variantId: String(variantId),
    quantity: integerOf(quantities[index]) ?? 0,
  }));
}

export default function Subscription() {
  const {t} = useTranslation();
  const {subscription} = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();

  return (
    <SubscriptionDetails
      subscription={subscription}
      back={
        <Link to="/account/subscriptions" className="text-small text-muted">
          <span aria-hidden="true">← </span>
          {t('account.subscription.back')}
        </Link>
      }
      actions={
        <div className="flex flex-col gap-4">
          {result?.ok && <FormStatus message={t('account.subscription.done')} />}
          {result && !result.ok && <FormStatus errors={result.errors} fields={[]} />}
          <SubscriptionActions allowed={subscription.allowedActions} />
          <SubscriptionProductsEditor subscription={subscription} />
        </div>
      }
    />
  );
}

/** The actions the contract allows now: each its own form, so it works without JavaScript too. */
function SubscriptionActions({allowed}: {allowed: CustomerSubscriptionAction[]}) {
  const {t} = useTranslation();
  const submission = useSubmission();
  const sending = (intent: CustomerSubscriptionAction) => submission?.get('intent') === intent;
  const simple = (['SKIP', 'PAUSE', 'RESUME'] as const).filter((action) => allowed.includes(action));
  const label = {
    SKIP: t('account.subscription.skip'),
    PAUSE: t('account.subscription.pause'),
    RESUME: t('account.subscription.resume'),
  };

  if (allowed.length === 0) return null;

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-heading">{t('account.subscription.actions')}</h2>
      {simple.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {simple.map((action) => (
            <Form key={action} method="post">
              <input type="hidden" name="intent" value={action} />
              <Button type="submit" variant="secondary" loading={sending(action)}>
                {label[action]}
              </Button>
            </Form>
          ))}
        </div>
      )}
      {allowed.includes('RESCHEDULE') && (
        <Form method="post" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="intent" value="RESCHEDULE" />
          <Field label={t('account.subscription.rescheduleDate')} name="date" type="date" required />
          <Button type="submit" variant="secondary" loading={sending('RESCHEDULE')}>
            {t('account.subscription.reschedule')}
          </Button>
        </Form>
      )}
      {allowed.includes('CANCEL') && (
        <Form method="post" className="flex flex-col items-start gap-3">
          <input type="hidden" name="intent" value="CANCEL" />
          <TextArea label={t('account.subscription.cancelReason')} name="reason" />
          <Button type="submit" variant="secondary" loading={sending('CANCEL')}>
            {t('account.subscription.cancel')}
          </Button>
        </Form>
      )}
    </div>
  );
}

const SUBSCRIPTION_QUERY = `#graphql
  query CustomerSubscription($customerAccessToken: String!, $id: ID!) {
    customer(customerAccessToken: $customerAccessToken) {
      subscription(id: $id) {
        ...SubscriptionDetails
      }
    }
  }
  ${SUBSCRIPTION_DETAILS_FRAGMENT}
` as const;

const SKIP_MUTATION = `#graphql
  mutation CustomerSubscriptionSkip($customerAccessToken: String!, $id: ID!) {
    customerSubscriptionSkip(customerAccessToken: $customerAccessToken, id: $id) {
      customerUserErrors {
        ...CustomerUserErrorFields
      }
    }
  }
  ${CUSTOMER_USER_ERROR_FRAGMENT}
` as const;

const PAUSE_MUTATION = `#graphql
  mutation CustomerSubscriptionPause($customerAccessToken: String!, $id: ID!) {
    customerSubscriptionPause(customerAccessToken: $customerAccessToken, id: $id) {
      customerUserErrors {
        ...CustomerUserErrorFields
      }
    }
  }
  ${CUSTOMER_USER_ERROR_FRAGMENT}
` as const;

const RESUME_MUTATION = `#graphql
  mutation CustomerSubscriptionResume($customerAccessToken: String!, $id: ID!) {
    customerSubscriptionResume(customerAccessToken: $customerAccessToken, id: $id) {
      customerUserErrors {
        ...CustomerUserErrorFields
      }
    }
  }
  ${CUSTOMER_USER_ERROR_FRAGMENT}
` as const;

const RESCHEDULE_MUTATION = `#graphql
  mutation CustomerSubscriptionReschedule($customerAccessToken: String!, $id: ID!, $date: Date!) {
    customerSubscriptionReschedule(customerAccessToken: $customerAccessToken, id: $id, date: $date) {
      customerUserErrors {
        ...CustomerUserErrorFields
      }
    }
  }
  ${CUSTOMER_USER_ERROR_FRAGMENT}
` as const;

const LINES_UPDATE_MUTATION = `#graphql
  mutation CustomerSubscriptionLinesUpdate(
    $customerAccessToken: String!
    $id: ID!
    $lines: [CustomerSubscriptionLineInput!]!
  ) {
    customerSubscriptionLinesUpdate(customerAccessToken: $customerAccessToken, id: $id, lines: $lines) {
      customerUserErrors {
        ...CustomerUserErrorFields
      }
    }
  }
  ${CUSTOMER_USER_ERROR_FRAGMENT}
` as const;

const CANCEL_MUTATION = `#graphql
  mutation CustomerSubscriptionCancel($customerAccessToken: String!, $id: ID!, $reason: String) {
    customerSubscriptionCancel(customerAccessToken: $customerAccessToken, id: $id, reason: $reason) {
      customerUserErrors {
        ...CustomerUserErrorFields
      }
    }
  }
  ${CUSTOMER_USER_ERROR_FRAGMENT}
` as const;
