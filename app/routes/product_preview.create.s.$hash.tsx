import {data, Form, Link, useActionData, useLoaderData} from 'react-router';
import {type AnalyticsRouteHandle, useTranslation} from '@cloudcart/nitrogen';
import {Image} from '@cloudcart/nitrogen-react';
import type {Route} from './+types/product_preview.create.s.$hash';
import type {ReviewInvitationLineFragment} from 'storefrontapi.generated';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {missingResource} from '~/lib/missing';
import {API_ERROR, formFields, integerOf, payloadOf, useSubmission} from '~/lib/action';
import {FORM_USER_ERROR_FRAGMENT} from '~/lib/fragments';
import {FormStatus, type FormError} from '~/components/FormFields';
import {ReviewFields} from '~/components/ReviewFields';
import {Button} from '~/components/ui/Button';
import {productPath} from '~/lib/urls';

/** The hash is a key: analytics reports the page with it masked, and the marketing pixels get nothing (B-390). */
export const handle = {analytics: {private: true}} satisfies AnalyticsRouteHandle;

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('reviewInvitation.title'));

const PAGE_SIZE = 20;

/**
 * /product_preview/create/s/{hash} — the review invitation a campaign e-mails a subscriber: the products they bought
 * and have not reviewed, each with a review form, as the platform's own page. The store's 404 for a link it did not
 * make.
 */
export async function loader({params, url, context}: Route.LoaderArgs) {
  // The subscriber's own orders: no cache keeps the answer.
  context.personal.mark("a subscriber's review invitation");
  const {productReviewInvitation: invitation, errors} = await context.storefront.query(REVIEW_INVITATION_QUERY, {
    variables: {hash: params.hash, first: PAGE_SIZE, after: url.searchParams.get('after')},
    cache: context.storefront.CacheNone(),
  });
  if (!invitation) throw missingResource(errors, 'Review invitation not found');

  return {invitation};
}

type InvitationResult = {lineId: string; ok: boolean; message?: string | null; errors?: FormError[]};

/** One line's review, through `productReviewCreateFromInvitation`; the line leaves the list once it is reviewed. */
export async function action({params, request, context}: Route.ActionArgs) {
  const form = await request.formData();
  const {text, optional} = formFields(form);
  const lineId = text('lineId');
  const payload = payloadOf(
    await context.storefront.mutate(REVIEW_FROM_INVITATION_MUTATION, {
      variables: {
        hash: params.hash,
        input: {
          lineId,
          // Anything but a whole number is sent as 0, which sf refuses with its own message.
          rating: integerOf(form.get('rating')) ?? 0,
          title: text('title'),
          comment: text('comment'),
          authorName: optional('authorName'),
          authorEmail: optional('authorEmail'),
        },
      },
    }),
    'productReviewCreateFromInvitation',
  );
  if (!payload) return data<InvitationResult>({lineId, ok: false, errors: [API_ERROR]});

  return data<InvitationResult>({
    lineId,
    ok: payload.userErrors.length === 0,
    message: payload.message,
    errors: payload.userErrors,
  });
}

export default function ReviewInvitation() {
  const {t} = useTranslation();
  const {invitation} = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const {nodes, pageInfo} = invitation.lines;

  return (
    <div className="mx-auto flex max-w-page flex-col gap-8 px-gutter py-10 md:px-gutter-md">
      <div className="flex flex-col gap-2">
        <h1 className="text-title">{t('reviewInvitation.title')}</h1>
        <p className="text-muted">{t('reviewInvitation.intro')}</p>
      </div>

      {result?.ok && <FormStatus message={result.message ?? t('reviews.thanks')} />}

      {nodes.length === 0 ? (
        <p>{t('reviewInvitation.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-10">
          {nodes.map((line) => (
            <li key={line.id}>
              <InvitationLine
                line={line}
                result={result && !result.ok && result.lineId === line.id ? result : undefined}
              />
            </li>
          ))}
        </ul>
      )}

      {pageInfo.hasNextPage && pageInfo.endCursor && (
        <Link to={`?after=${encodeURIComponent(pageInfo.endCursor)}`} className="inline-link">
          {t('reviewInvitation.more')}
        </Link>
      )}
    </div>
  );
}

/** A bought product and its review form. */
function InvitationLine({line, result}: {line: ReviewInvitationLineFragment; result?: InvitationResult}) {
  const {t} = useTranslation();
  const submission = useSubmission();
  const sending = submission?.get('lineId') === line.id;
  const idPrefix = `review-${line.id.replace(/\W+/g, '-')}`;

  return (
    <article className="grid gap-6 md:grid-cols-[auto_1fr]">
      <div className="flex flex-col gap-2 md:w-40">
        {line.image ? (
          <Image
            data={line.image}
            alt=""
            aspectRatio="1/1"
            width={160}
            className="w-full rounded-card object-contain"
          />
        ) : (
          <span className="aspect-square w-full rounded-card bg-surface" />
        )}
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-heading">
            {line.product ? <Link to={productPath(line.product.handle)}>{line.title}</Link> : line.title}
          </h2>
          <p className="text-small text-muted">{t('reviewInvitation.order', {number: line.orderNumber})}</p>
        </div>
        <Form method="post" className="flex flex-col gap-4">
          <input type="hidden" name="lineId" value={line.id} />
          <ReviewFields idPrefix={idPrefix} errors={result?.errors} askName={line.authorNameRequired} />
          <FormStatus errors={result?.errors} fields={['title', 'comment', 'authorName', 'authorEmail']} />
          <Button type="submit" loading={sending}>
            {t('reviews.send')}
          </Button>
        </Form>
      </div>
    </article>
  );
}

const REVIEW_INVITATION_QUERY = `#graphql
  fragment ReviewInvitationLine on ProductReviewInvitationLine {
    id
    title
    orderNumber
    authorNameRequired
    image {
      url
      altText
      width
      height
    }
    product {
      handle
    }
  }
  query ReviewInvitation($hash: String!, $first: Int, $after: String) {
    productReviewInvitation(hash: $hash) {
      lines(first: $first, after: $after) {
        nodes {
          ...ReviewInvitationLine
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  }
` as const;

const REVIEW_FROM_INVITATION_MUTATION = `#graphql
  mutation ProductReviewCreateFromInvitation($hash: String!, $input: ProductReviewInvitationInput!) {
    productReviewCreateFromInvitation(hash: $hash, input: $input) {
      message
      userErrors {
        ...FormUserErrorFields
      }
    }
  }
  ${FORM_USER_ERROR_FRAGMENT}
` as const;
