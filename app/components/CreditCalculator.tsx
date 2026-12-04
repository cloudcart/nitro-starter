import {useEffect, useState} from 'react';
import {useFetcher} from 'react-router';
import {getCartUserErrors, type OptimisticCartLineInput, useTranslation} from '@cloudcart/nitrogen';
import {Image, Money, useAddToCart} from '@cloudcart/nitrogen-react';
import type {CreditOfferFragment, CreditOfferMoneyFragment} from 'storefrontapi.generated';
import {Dialog} from '~/components/Dialog';
import {Field, SelectField} from '~/components/FormFields';
import {Button} from '~/components/ui/Button';
import {formatPercent} from '~/lib/format';
import type {action as cartAction} from '~/routes/cart';
import type {loader as creditLoader} from '~/routes/product-credit';

/** How long a typed down payment rests before the provider is asked again. */
const PAUSE_MS = 500;

type Plan = CreditOfferFragment['plans'][number];

/** The plans shown and the down payment they are for. */
type Answer = {down: number; plans: Plan[]};

/**
 * One provider's calculator for the variant, in a dialog, as the store's checkout has it: a down payment that changes
 * every plan, the provider's plans to choose from — so many instalments of so much — and the one chosen set out under
 * it: the monthly instalment, the APR, what is repaid in all. "Buy in instalments" adds one piece with the plan, which
 * the store checks and keeps as the cart's payment (`creditPlan`), and opens the checkout with it chosen, as the
 * classic storefront's calculator does. While the provider is asked again the plans shown stay, dimmed, so nothing
 * moves; the button waits for the answer.
 */
export function CreditCalculator({
  open,
  onClose,
  offer,
  variantId,
  price,
  line,
}: {
  open: boolean;
  onClose: () => void;
  /** The provider's offer with no down payment, as the page has it. */
  offer: CreditOfferFragment;
  /** The variant the offer is for. */
  variantId: string;
  price: CreditOfferMoneyFragment;
  /** The line the cart shows until the store's cart comes back (`useOptimisticCart`): the page's own variant. */
  line?: OptimisticCartLineInput['selectedVariant'];
}) {
  const {t, language} = useTranslation();
  const [typed, setTyped] = useState('');
  const down = toAmount(typed);
  // The down payment the buyer stopped at: the provider is asked for it after a pause, not for every key.
  const [settled, setSettled] = useState(0);
  useEffect(() => {
    if (down === settled) return;
    const timer = setTimeout(() => setSettled(down), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [down, settled]);

  const {load, data} = useFetcher<typeof creditLoader>();
  const handle = offer.provider.handle;
  useEffect(() => {
    if (settled > 0) {
      void load(
        `/product-credit?${new URLSearchParams({variant: variantId, provider: handle, down: String(settled)})}`,
      );
    }
  }, [settled, variantId, handle, load]);

  const answered: Answer | null =
    settled === 0
      ? {down: 0, plans: offer.plans}
      : data && data.down === settled
        ? {down: settled, plans: data.offer?.plans ?? []}
        : null;
  // The last answer stays on screen while the next is asked.
  const [shown, setShown] = useState<Answer>({down: 0, plans: offer.plans});
  if (answered && (answered.down !== shown.down || answered.plans !== shown.plans)) setShown(answered);
  const asking = !answered || down !== settled;

  // The buyer's plan, kept by its id and months when the plans change with the down payment; else the first.
  const [choice, setChoice] = useState<Pick<Plan, 'id' | 'months'> | null>(null);
  const at = planIndex(shown.plans, choice);
  const plan = at >= 0 ? shown.plans[at] : undefined;

  const {add, fetcher: adding} = useAddToCart<typeof cartAction>({fetcherKey: `credit-${variantId}`});
  const leaving = useCheckoutAfterAdd(adding);
  const refused = adding.state === 'idle' && adding.data && !leaving;
  const refusal = refused
    ? (getCartUserErrors(adding.data)[0]?.message ?? (adding.data?.cart ? null : t('product.credit.error')))
    : null;
  const percent = (rate: number) => formatPercent(rate, language);

  return (
    <Dialog
      variant="modal"
      open={open}
      onClose={onClose}
      heading={t('product.credit.heading', {provider: offer.provider.title})}
    >
      <div className="flex flex-col gap-5 p-5">
        <div className="flex items-center justify-between gap-4">
          {/* 32 px high: from the image CDN at 1×–3× when the merchant uploaded it, else the file as it is. */}
          {offer.provider.imageUrl ? (
            <Image
              src={offer.provider.imageUrl}
              alt={offer.provider.title}
              width="auto"
              height={32}
              className="h-8 w-auto object-contain"
            />
          ) : (
            <span className="font-medium">{offer.provider.title}</span>
          )}
          <p className="flex flex-col items-end">
            <span className="text-small text-muted">{t('product.credit.price')}</span>
            <Money data={price}>{(amount) => <span className="font-medium">{amount}</span>}</Money>
          </p>
        </div>
        <Field
          label={t('product.credit.downPayment')}
          name="downPayment"
          inputMode="decimal"
          autoComplete="off"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <div aria-busy={asking || undefined} className={`transition-opacity ${asking ? 'opacity-50' : ''}`}>
          {shown.plans.length && plan ? (
            <div className="flex flex-col gap-3">
              <SelectField
                label={t('product.credit.planCount')}
                name="creditPlan"
                value={String(at)}
                onChange={(event) => {
                  const picked = shown.plans[Number(event.target.value)];
                  if (picked) setChoice({id: picked.id, months: picked.months});
                }}
                options={shown.plans.map((option, index) => ({
                  value: String(index),
                  label: t('product.credit.planOption', {
                    count: option.months,
                    amount: option.monthlyPayment.formatted,
                    rate: percent(option.annualPercentageRate),
                  }),
                }))}
              />
              <dl className="notranslate grid grid-cols-3 gap-3 rounded-card border border-border p-4 text-small">
                <Figure label={t('product.credit.monthly')}>
                  <Money data={plan.monthlyPayment} />
                </Figure>
                <Figure label={t('product.credit.rate')}>{percent(plan.annualPercentageRate)}</Figure>
                <Figure label={t('product.credit.total')}>
                  <Money data={plan.totalRepayment} />
                </Figure>
              </dl>
            </div>
          ) : (
            <p className="text-muted">{t('product.credit.noPlans')}</p>
          )}
        </div>
        {refusal && (
          <p role="alert" className="text-small text-error">
            {refusal}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <Button
            fullWidth
            disabled={!plan || asking}
            loading={adding.state !== 'idle' || leaving}
            onClick={() => {
              if (!plan) return;
              add([{merchandiseId: variantId, quantity: 1, ...(line ? {selectedVariant: line} : {})}], {
                creditPlan: {paymentMethodHandle: handle, creditPlanId: plan.id, downPayment: shown.down},
              });
            }}
          >
            {t('product.credit.buy')}
          </Button>
          <p className="text-center text-small text-muted">{t('product.credit.next')}</p>
        </div>
      </div>
    </Dialog>
  );
}

/** One of the chosen plan's three figures: its name above, the value under it. */
function Figure({label, children}: {label: string; children: React.ReactNode}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-muted">{label}</dt>
      <dd className="font-bold">{children}</dd>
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

/** A typed amount — a comma for the decimal point — in whole cents; anything else is no down payment. */
function toAmount(typed: string) {
  const amount = Number(typed.trim().replace(',', '.'));
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : 0;
}

/** The chosen plan's place among `plans`: the same id and months, else the same months, else the first. */
function planIndex(plans: Plan[], choice: Pick<Plan, 'id' | 'months'> | null) {
  if (!plans.length) return -1;
  if (!choice) return 0;
  const same = plans.findIndex((plan) => plan.id === choice.id && plan.months === choice.months);
  if (same >= 0) return same;
  const months = plans.findIndex((plan) => plan.months === choice.months);
  return Math.max(months, 0);
}
