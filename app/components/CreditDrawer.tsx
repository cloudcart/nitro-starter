import {type ReactNode, useEffect, useState} from 'react';
import {useFetcher} from 'react-router';
import {getCartUserErrors, type OptimisticCartLineInput, useTranslation} from '@cloudcart/nitrogen';
import {Image, Money, useAddToCart} from '@cloudcart/nitrogen-react';
import type {CreditOfferFragment, CreditOfferMoneyFragment} from 'storefrontapi.generated';
import {Dialog} from '~/components/Dialog';
import {Field, SelectField} from '~/components/FormFields';
import {Button} from '~/components/ui/Button';
import {Radio} from '~/components/ui/Field';
import {formatPercent} from '~/lib/format';
import type {action as cartAction} from '~/routes/cart';
import type {loader as creditLoader} from '~/routes/product-credit';

/** How long a typed down payment rests before the provider is asked again. */
const PAUSE_MS = 500;

type Offer = CreditOfferFragment;
type Plan = Offer['plans'][number];

/** The plans shown, the provider and the down payment they are for. */
type Answer = {handle: string; down: number; plans: Plan[]};

/**
 * Buying on credit, in a side panel: the providers the store works with for the variant's price to choose from — each
 * with its lowest monthly payment — and the chosen one's calculator, as the store's checkout has it: a down payment,
 * typed once for all of them, that changes every plan; the provider's plans — so many instalments of so much — and
 * the one chosen set out under them: the monthly instalment, the APR, what is repaid in all. "Buy in instalments" adds
 * one piece with the plan, which the store checks and keeps as the cart's payment (`creditPlan`), and opens the
 * checkout with it chosen, as the classic storefront's calculator does. While a provider is asked again the plans
 * shown stay, dimmed, so nothing moves; the button waits for the answer.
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
  /** The providers' offers with no down payment, as the page has them; at least one. */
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
  const [typed, setTyped] = useState('');
  const down = toAmount(typed);
  // The down payment the buyer stopped at: a provider is asked for it after a pause, not for every key.
  const [settled, setSettled] = useState(0);
  useEffect(() => {
    if (down === settled) return;
    const timer = setTimeout(() => setSettled(down), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [down, settled]);

  const {shown, asking: askingProvider} = useCreditPlans(offer, variantId, settled);
  const asking = askingProvider || down !== settled;

  // The buyer's plan, kept by its id and months when the plans change; else the first.
  const [choice, setChoice] = useState<Pick<Plan, 'id' | 'months'> | null>(null);
  const at = planIndex(shown.plans, choice);
  const plan = at >= 0 ? shown.plans[at] : undefined;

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
        <div className="flex flex-1 flex-col gap-6 p-5">
          <p className="flex items-baseline justify-between gap-4">
            <span className="text-muted">{t('product.credit.price')}</span>
            <Money data={price}>{(amount) => <span className="text-subheading">{amount}</span>}</Money>
          </p>
          {offers.length > 1 ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 font-medium">{t('product.credit.provider')}</legend>
              {offers.map((one) => (
                <label
                  key={one.provider.handle}
                  className="flex cursor-pointer items-center gap-3 rounded-card border-2 border-border px-4 py-3 has-checked:border-accent has-focus-visible:ring-2 has-focus-visible:ring-accent"
                >
                  <Radio
                    name="creditProvider"
                    value={one.provider.handle}
                    checked={one.provider.handle === offer.provider.handle}
                    onChange={() => onHandleChange(one.provider.handle)}
                    className="sr-only"
                  />
                  <ProviderCard offer={one} />
                </label>
              ))}
            </fieldset>
          ) : (
            <div className="flex items-center gap-3 rounded-card border border-border px-4 py-3">
              <ProviderCard offer={offer} />
            </div>
          )}
          <Field
            label={t('product.credit.downPayment')}
            name="downPayment"
            inputMode="decimal"
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <div aria-busy={asking || undefined} className={`transition-opacity ${asking ? 'opacity-50' : ''}`}>
            {plan ? (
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
            disabled={!plan || asking}
            loading={adding.state !== 'idle' || leaving}
            onClick={() => {
              if (!plan) return;
              add([{merchandiseId: variantId, quantity: 1, ...(line ? {selectedVariant: line} : {})}], {
                creditPlan: {
                  paymentMethodHandle: shown.handle,
                  creditPlanId: plan.id,
                  downPayment: shown.down,
                },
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

/** A provider as a choice: its logo, its name and its lowest monthly payment for the variant. */
function ProviderCard({offer}: {offer: Offer}) {
  const {t} = useTranslation();
  // sf gives the plans lowest monthly payment first, and never none (B-226).
  const cheapest = offer.plans[0]!;
  return (
    <>
      <span className="flex h-8 w-24 shrink-0 items-center">
        {/* 32 px high: from the image CDN at 1×–3× when the merchant uploaded it, else the file as it is. */}
        {offer.provider.imageUrl && (
          <Image
            src={offer.provider.imageUrl}
            alt=""
            width="auto"
            height={32}
            className="max-h-full w-auto object-contain"
          />
        )}
      </span>
      <span className="min-w-0 flex-1 truncate">{offer.provider.title}</span>
      <Money data={cheapest.monthlyPayment}>
        {(amount) => <span className="shrink-0 font-medium">{t('product.instalmentMonthly', {amount})}</span>}
      </Money>
    </>
  );
}

/**
 * The chosen provider's plans at the down payment: the page's own with none, else asked of that provider alone
 * (`/product-credit`). The last answer for the provider stays while the next is asked (`asking`); a provider not yet
 * answered shows its plans with no down payment meanwhile.
 */
function useCreditPlans(offer: Offer, variantId: string, down: number) {
  const handle = offer.provider.handle;
  const {load, data} = useFetcher<typeof creditLoader>();
  useEffect(() => {
    if (down > 0) {
      void load(`/product-credit?${new URLSearchParams({variant: variantId, provider: handle, down: String(down)})}`);
    }
  }, [down, variantId, handle, load]);

  const answered: Answer | null =
    down === 0
      ? {handle, down: 0, plans: offer.plans}
      : data && data.provider === handle && data.down === down
        ? {handle, down, plans: data.offer?.plans ?? []}
        : null;
  const [kept, setKept] = useState<Answer>({handle, down: 0, plans: offer.plans});
  if (answered && (answered.handle !== kept.handle || answered.down !== kept.down || answered.plans !== kept.plans)) {
    setKept(answered);
  }
  const shown = kept.handle === handle ? kept : {handle, down: 0, plans: offer.plans};
  return {shown, asking: !answered};
}

/** One of the chosen plan's three figures: its name above, the value under it. */
function Figure({label, children}: {label: string; children: ReactNode}) {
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
