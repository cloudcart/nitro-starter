import {type ReactNode, useEffect, useState} from 'react';
import {getCartUserErrors, type OptimisticCartLineInput, useTranslation} from '@cloudcart/nitrogen';
import {Image, Money, useAddToCart} from '@cloudcart/nitrogen-react';
import type {CreditOfferFragment, CreditOfferMoneyFragment} from 'storefrontapi.generated';
import {Dialog} from '~/components/Dialog';
import {SelectField} from '~/components/FormFields';
import {Badge} from '~/components/ui/Badge';
import {Button} from '~/components/ui/Button';
import {formatPercent} from '~/lib/format';
import type {action as cartAction} from '~/routes/cart';

type Offer = CreditOfferFragment;

/**
 * Buying on credit, in a side panel, in two steps: the providers the store works with for the variant's price — each
 * its logo and its lowest monthly payment — and the chosen provider's plans, so many instalments of so much (as the
 * store's checkout lists them). Under them the plan chosen: the monthly instalment, then the product's price, the APR
 * and what is repaid in all. "Buy in instalments" adds one piece with the plan, which the store checks and keeps as
 * the cart's payment (`creditPlan`), and opens the checkout with it chosen, as the classic storefront's calculator
 * does. Another provider starts from its lowest monthly payment, the figure its card shows.
 */
export function CreditDrawer({
  open,
  onClose,
  offers,
  handle,
  onHandleChange,
  variantId,
  price,
  line,
}: {
  open: boolean;
  onClose: () => void;
  /** The providers' offers, as the page has them; at least one. */
  offers: Offer[];
  /** The provider chosen. */
  handle: string;
  onHandleChange: (handle: string) => void;
  /** The variant the offers are for. */
  variantId: string;
  price: CreditOfferMoneyFragment;
  /** The line the cart shows until the store's cart comes back (`useOptimisticCart`): the page's own variant. */
  line?: OptimisticCartLineInput['selectedVariant'];
}) {
  const {t, language} = useTranslation();
  const offer = offers.find((one) => one.provider.handle === handle) ?? offers[0]!;
  // The plan chosen, by its place among the provider's: a provider chosen again starts from its first (`choose`).
  const [at, setAt] = useState(0);
  const plan = offer.plans[at] ?? offer.plans[0]!;
  const choose = (next: string) => {
    onHandleChange(next);
    setAt(0);
  };

  const {add, fetcher: adding} = useAddToCart<typeof cartAction>({fetcherKey: `credit-${variantId}`});
  const leaving = useCheckoutAfterAdd(adding);
  const refusal =
    adding.state === 'idle' && adding.data && !leaving
      ? (getCartUserErrors(adding.data)[0]?.message ?? (adding.data.cart ? null : t('product.credit.error')))
      : null;
  const percent = (rate: number) => formatPercent(rate, language);

  return (
    <Dialog variant="drawer" open={open} onClose={onClose} heading={t('product.instalments')}>
      <div className="flex min-h-full flex-col">
        <div className="flex flex-1 flex-col gap-8 p-5">
          {offers.length > 1 && (
            <fieldset className="flex flex-col gap-2">
              <Step as="legend" number={1}>
                {t('product.credit.provider')}
              </Step>
              {offers.map((one) => (
                <label
                  key={one.provider.handle}
                  className="group flex cursor-pointer items-center gap-3 rounded-card border border-border px-4 py-3 transition-colors hover:border-foreground has-checked:border-accent has-checked:ring-1 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
                >
                  <input
                    type="radio"
                    name="creditProvider"
                    value={one.provider.handle}
                    checked={one.provider.handle === offer.provider.handle}
                    onChange={() => choose(one.provider.handle)}
                    className="sr-only"
                  />
                  {/* The radio's mark, drawn: the browser's own is hidden for the card's border to show the choice. */}
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-control group-has-checked:border-accent"
                  >
                    <span className="size-2.5 scale-0 rounded-full bg-accent transition-transform group-has-checked:scale-100" />
                  </span>
                  <ProviderLogo offer={one} />
                  <span className="ml-auto flex shrink-0 items-center gap-2">
                    <ZeroInterest plan={one.plans[0]!} />
                    <Money data={one.plans[0]!.monthlyPayment}>
                      {(amount) => (
                        <span className="text-small font-medium">{t('product.instalmentMonthly', {amount})}</span>
                      )}
                    </Money>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {offers.length === 1 && <ProviderLogo offer={offer} />}
          <div className="flex flex-col gap-2">
            {offers.length > 1 && (
              <Step as="p" number={2}>
                {t('product.credit.planCount')}
              </Step>
            )}
            <SelectField
              label={t('product.credit.planCount')}
              // The step above names it when there are steps.
              className={offers.length > 1 ? '[&>label]:sr-only' : ''}
              name="creditPlan"
              value={String(offer.plans.indexOf(plan))}
              onChange={(event) => setAt(Number(event.target.value))}
              options={offer.plans.map((option, index) => ({
                value: String(index),
                label: t('product.credit.planOption', {
                  count: option.months,
                  amount: option.monthlyPayment.formatted,
                  rate: percent(option.annualPercentageRate),
                }),
              }))}
            />
          </div>
          {/* The plan chosen, read out as it changes. */}
          <section aria-live="polite" className="notranslate flex flex-col gap-4 rounded-card bg-surface p-4">
            <p className="flex flex-col gap-1">
              <span className="text-small text-muted">{t('product.credit.monthly')}</span>
              <span className="flex flex-wrap items-baseline gap-x-2">
                <Money data={plan.monthlyPayment}>{(amount) => <span className="text-h4">{amount}</span>}</Money>
                <span className="text-muted">{t('product.credit.times', {count: plan.months})}</span>
                <ZeroInterest plan={plan} className="self-center" />
              </span>
            </p>
            <dl className="flex flex-col gap-2 border-t border-border pt-4 text-small">
              <Row label={t('product.credit.productPrice')}>
                <Money data={price} />
              </Row>
              <Row label={t('product.credit.rate')}>{percent(plan.annualPercentageRate)}</Row>
              <Row label={t('product.credit.total')} strong>
                <Money data={plan.totalRepayment} />
              </Row>
            </dl>
          </section>
        </div>
        {/* In view while the panel scrolls: the choice above, the way on here. */}
        <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-background p-5">
          {refusal && (
            <p role="alert" className="text-small text-error">
              {refusal}
            </p>
          )}
          <Button
            fullWidth
            loading={adding.state !== 'idle' || leaving}
            onClick={() =>
              add([{merchandiseId: variantId, quantity: 1, ...(line ? {selectedVariant: line} : {})}], {
                creditPlan: {paymentMethodHandle: offer.provider.handle, creditPlanId: plan.id, downPayment: 0},
              })
            }
          >
            {t('product.credit.buy')}
          </Button>
          <p className="text-center text-small text-muted">{t('product.credit.next')}</p>
        </div>
      </div>
    </Dialog>
  );
}

/** "0% interest", before a plan's figure when its nominal rate is 0 (`interestRate`; the APR may still have fees). */
export function ZeroInterest({
  plan,
  className = '',
}: {
  plan: Pick<Offer['plans'][number], 'interestRate'>;
  className?: string;
}) {
  const {t} = useTranslation();
  if (plan.interestRate !== 0) return null;
  return (
    <Badge variant="success" size="small" className={`shrink-0 ${className}`}>
      {t('product.credit.zeroInterest')}
    </Badge>
  );
}

/** A step's title, with its number: a group's legend, or the line over a control that keeps its own label. */
function Step({as: Tag, number, children}: {as: 'legend' | 'p'; number: number; children: ReactNode}) {
  return (
    <Tag aria-hidden={Tag === 'p' || undefined} className="mb-2 flex items-center gap-2 font-medium">
      <span
        aria-hidden="true"
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-foreground text-small text-background"
      >
        {number}
      </span>
      {children}
    </Tag>
  );
}

/**
 * A provider as the buyer knows it: its logo, named by its title for screen readers; its title when the merchant
 * uploaded no logo. 32 px high: from the image CDN at 1×–3× when the merchant uploaded it, else the file as it is.
 */
export function ProviderLogo({offer, height = 32}: {offer: Offer; height?: 24 | 32}) {
  return offer.provider.imageUrl ? (
    <Image
      src={offer.provider.imageUrl}
      alt={offer.provider.title}
      width="auto"
      height={height}
      className={`${height === 24 ? 'h-6' : 'h-8'} w-auto max-w-32 shrink-0 object-contain object-left`}
    />
  ) : (
    <span className="min-w-0 truncate font-medium">{offer.provider.title}</span>
  );
}

/** One line of the plan's summary: its name, and its value at the end. */
function Row({label, strong = false, children}: {label: string; strong?: boolean; children: ReactNode}) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? 'font-medium' : ''}`}>
      <dt className={strong ? '' : 'text-muted'}>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * Once the add with the plan answers with the cart, the checkout opens on it (`checkoutUrl`): true from then on, so the
 * button stays busy while the browser leaves. An answer with a refusal leaves the buyer here. A step back from the
 * checkout to this page as the browser kept it (its back-forward cache) finds the button ready again.
 */
function useCheckoutAfterAdd(adding: ReturnType<typeof useAddToCart<typeof cartAction>>['fetcher']) {
  const answer = adding.state === 'idle' ? adding.data : undefined;
  const url = answer && getCartUserErrors(answer).length === 0 ? answer.cart?.checkoutUrl : undefined;
  // The answer the browser already left with, once it shows this page again.
  const [left, setLeft] = useState<unknown>(null);
  useEffect(() => {
    if (!url) return;
    window.location.assign(url);
    const back = (event: PageTransitionEvent) => {
      if (event.persisted) setLeft(answer);
    };
    window.addEventListener('pageshow', back);
    return () => window.removeEventListener('pageshow', back);
  }, [url, answer]);
  return Boolean(url) && left !== answer;
}
