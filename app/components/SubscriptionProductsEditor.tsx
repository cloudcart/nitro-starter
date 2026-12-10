import {useEffect, useState} from 'react';
import {Form, useFetcher} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import {Money} from '@cloudcart/nitrogen-react';
import type {SubscriptionDetailsFragment} from 'storefrontapi.generated';
import type {SubscriptionProductsAnswer} from '~/routes/account_.subscriptions.$reference.products';
import {DateText} from '~/components/DateText';
import {SubscriptionLineThumbnail, SubscriptionLineTitle} from '~/components/SubscriptionDetails';
import {Button} from '~/components/ui/Button';
import {Input, Select} from '~/components/ui/Field';
import {QuantityStepper} from '~/components/ui/QuantityStepper';
import {RemoveIcon} from '~/components/ui/icons';
import {useSubmission} from '~/lib/action';

/** The most of one product a delivery can carry, as the API takes it. */
const MAX_QUANTITY = 99;
/** How long the search waits after the last key before it asks. */
const SEARCH_DELAY_MS = 300;

type EditableLine = {
  variantId: string;
  title: string;
  variantTitle: string | null;
  imageUrl: string | null;
  quantity: number;
};
type EligibleProduct = SubscriptionProductsAnswer['products'][number];

/**
 * The customer's own change of a subscription's products (`CHANGE_PRODUCTS`): its lines with their quantities and a
 * way to remove each, and a search of the products its plan is offered on to add or swap to. The whole list is posted
 * at once, to the subscription page's action, and applies from the next delivery. Shown only while `allowedActions`
 * offers it; when it does not and `productsEditableUntil` has passed, a note says the next delivery's products are
 * settled.
 */
export function SubscriptionProductsEditor({subscription}: {subscription: SubscriptionDetailsFragment}) {
  const {t} = useTranslation();
  const allowed = subscription.allowedActions.includes('CHANGE_PRODUCTS');
  const until = subscription.productsEditableUntil;

  if (!allowed) {
    return until ? <p className="text-small text-muted">{t('account.subscription.products.locked')}</p> : null;
  }

  return (
    <details className="rounded-card border border-control p-4">
      <summary className="cursor-pointer font-medium">{t('account.subscription.products.edit')}</summary>
      <div className="mt-4 flex flex-col gap-6">
        <p className="text-small text-muted">
          {t('account.subscription.products.help')}
          {until && (
            <>
              {' '}
              {t('account.subscription.products.until')}{' '}
              <DateText value={until} options={{dateStyle: 'medium', timeStyle: 'short'}} />.
            </>
          )}
        </p>
        {/* Keyed on the saved list: after a save the editor starts again from what the subscription now delivers. */}
        <ProductsForm
          key={subscription.lines.map((line) => `${line.variantId}:${line.quantity}`).join(',')}
          reference={subscription.reference}
          initial={subscription.lines.flatMap((line) =>
            line.variantId
              ? [
                  {
                    variantId: line.variantId,
                    title: line.title,
                    variantTitle: line.variantTitle ?? null,
                    imageUrl: line.imageUrl ?? null,
                    quantity: Math.round(line.quantity),
                  },
                ]
              : [],
          )}
        />
      </div>
    </details>
  );
}

function ProductsForm({reference, initial}: {reference: string; initial: EditableLine[]}) {
  const {t} = useTranslation();
  const [lines, setLines] = useState(initial);
  const sending = useSubmission()?.get('intent') === 'CHANGE_PRODUCTS';

  const setQuantity = (variantId: string, quantity: number) =>
    setLines((current) => current.map((line) => (line.variantId === variantId ? {...line, quantity} : line)));
  const remove = (variantId: string) => setLines((current) => current.filter((line) => line.variantId !== variantId));
  const add = (line: Omit<EditableLine, 'quantity'>) =>
    setLines((current) =>
      current.some((existing) => existing.variantId === line.variantId)
        ? current.map((existing) =>
            existing.variantId === line.variantId
              ? {...existing, quantity: Math.min(MAX_QUANTITY, existing.quantity + 1)}
              : existing,
          )
        : [...current, {...line, quantity: 1}],
    );

  return (
    <div className="flex flex-col gap-6">
      <Form method="post" className="flex flex-col gap-4">
        <input type="hidden" name="intent" value="CHANGE_PRODUCTS" />
        {lines.length === 0 ? (
          <p className="text-small text-error">{t('account.subscription.products.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {lines.map((line) => (
              <li key={line.variantId} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="variantId" value={line.variantId} />
                <input type="hidden" name="quantity" value={line.quantity} />
                <SubscriptionLineThumbnail url={line.imageUrl} />
                <SubscriptionLineTitle title={line.title} variantTitle={line.variantTitle} />
                <div className="flex items-center gap-2">
                  <QuantityStepper
                    value={line.quantity}
                    max={MAX_QUANTITY}
                    label={t('quantity.of', {title: line.title})}
                    onChange={(quantity) => setQuantity(line.variantId, quantity)}
                  />
                  <button
                    type="button"
                    className="grid size-11 place-items-center rounded-button text-muted hover:text-foreground"
                    aria-label={t('account.subscription.products.remove', {title: line.title})}
                    onClick={() => remove(line.variantId)}
                  >
                    <RemoveIcon className="size-5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={sending} disabled={lines.length === 0}>
            {t('account.subscription.products.save')}
          </Button>
          <Button variant="secondary" onClick={() => setLines(initial)} disabled={sending}>
            {t('account.subscription.products.reset')}
          </Button>
        </div>
      </Form>
      <ProductSearch reference={reference} onAdd={add} />
    </div>
  );
}

/** The plan's products, searched by title as the customer types; an empty search lists the first of them. */
function ProductSearch({reference, onAdd}: {reference: string; onAdd: (line: Omit<EditableLine, 'quantity'>) => void}) {
  const {t} = useTranslation();
  const fetcher = useFetcher<SubscriptionProductsAnswer>();
  const [term, setTerm] = useState('');
  const {load} = fetcher;
  const path = `/account/subscriptions/${encodeURIComponent(reference)}/products`;

  useEffect(() => {
    const timer = setTimeout(
      () => void load(`${path}?${new URLSearchParams({q: term.trim()}).toString()}`),
      SEARCH_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [load, path, term]);

  const products = fetcher.data?.products;

  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-medium">{t('account.subscription.products.add')}</h3>
      <Input
        type="search"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        placeholder={t('account.subscription.products.searchPlaceholder')}
        aria-label={t('account.subscription.products.searchPlaceholder')}
      />
      <div aria-live="polite" aria-busy={fetcher.state !== 'idle'}>
        {products && products.length === 0 && (
          <p className="text-small text-muted">{t('account.subscription.products.noResults')}</p>
        )}
        {products && products.length > 0 && (
          <ul className="flex flex-col gap-3">
            {products.map((product) => (
              <EligibleProductRow key={product.productId} product={product} onAdd={onAdd} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function EligibleProductRow({
  product,
  onAdd,
}: {
  product: EligibleProduct;
  onAdd: (line: Omit<EditableLine, 'quantity'>) => void;
}) {
  const {t} = useTranslation();
  const [variantId, setVariantId] = useState(product.variants[0]?.id ?? '');
  const variant = product.variants.find((candidate) => candidate.id === variantId) ?? product.variants[0];
  if (!variant) return null;

  return (
    <li className="flex flex-wrap items-center gap-3">
      <SubscriptionLineThumbnail url={product.imageUrl ?? null} />
      <SubscriptionLineTitle
        title={product.title}
        variantTitle={product.variants.length > 1 ? null : (variant.title ?? null)}
      />
      {product.variants.length > 1 && (
        <Select
          className="w-44"
          value={variant.id}
          onChange={(event) => setVariantId(event.target.value)}
          aria-label={t('account.subscription.products.variantOf', {title: product.title})}
        >
          {product.variants.map((option) => (
            <option key={option.id} value={option.id}>
              {option.title ?? product.title}
            </option>
          ))}
        </Select>
      )}
      <Money data={variant.price} className="whitespace-nowrap" />
      <Button
        variant="secondary"
        aria-label={t('account.subscription.products.addOne', {title: product.title})}
        onClick={() =>
          onAdd({
            variantId: variant.id,
            title: product.title,
            variantTitle: variant.title ?? null,
            imageUrl: product.imageUrl ?? null,
          })
        }
      >
        {t('account.subscription.products.addButton')}
      </Button>
    </li>
  );
}
