import {useTranslation} from '@cloudcart/nitrogen';
import {moneyWithFormat} from '@cloudcart/nitrogen-react';
import {useRouteLoaderData} from 'react-router';
import type {SellingPlanGroupFieldsFragment} from 'storefrontapi.generated';
import {RadioField} from '~/components/FormFields';
import {Badge} from '~/components/ui/Badge';
import {formatPercent} from '~/lib/format';
import type {RootLoader} from '~/root';

type Plan = SellingPlanGroupFieldsFragment['plans'][number];

/**
 * "One-time purchase" or a subscription, as the store's product page offers it (the Subscriptions app): the merchant's
 * groups with their plans — how often, what it takes off the first order, a prepaid plan's note — and that a
 * subscription can be cancelled from the account. Nothing for a product the store sells no subscription for. The plan
 * chosen goes with the line (`CartLineInput.sellingPlanId`); the cart answers the price.
 */
export function SellingPlanPicker({
  groups,
  value,
  onChange,
}: {
  groups: SellingPlanGroupFieldsFragment[];
  /** The plan chosen, or null for a one-time purchase. */
  value: string | null;
  onChange: (planId: string | null) => void;
}) {
  const {t, language} = useTranslation();
  // The store's money format, for an amount the API gives as a number (B-416).
  const format = useRouteLoaderData<RootLoader>('root')?.header.shop.currencyFormat ?? null;
  if (!groups.length) return null;

  /** What the plan takes off, in the store's terms: "−10%", "−5,00 €", or the plan's own price. */
  const saving = (plan: Plan) => {
    const adjustment = plan.priceAdjustment;
    if (!adjustment) return null;
    if (adjustment.type === 'PERCENTAGE') return `−${formatPercent(Number(adjustment.value), language)}`;
    if (adjustment.type === 'FIXED_AMOUNT' && format)
      return `−${moneyWithFormat(adjustment.value, plan.price.currencyCode, format).formatted}`;
    // An absolute price is the plan's price, as the store writes it.
    return adjustment.type === 'PRICE' ? plan.price.formatted : null;
  };

  return (
    <fieldset className="flex flex-col gap-3 rounded-card border border-border p-4">
      <legend className="px-1 font-medium">{t('product.subscription.title')}</legend>
      <RadioField
        name="sellingPlan"
        value=""
        checked={value === null}
        onChange={() => onChange(null)}
        label={t('product.subscription.oneTime')}
      />
      {groups.map((group) => (
        <div key={group.id} className="flex flex-col gap-2">
          <p className="text-small text-muted">{group.name || t('product.subscription.subscribe')}</p>
          {group.plans.map((plan) => (
            <RadioField
              key={plan.id}
              name="sellingPlan"
              value={plan.id}
              checked={value === plan.id}
              onChange={() => onChange(plan.id)}
              label={
                <span className="flex flex-col">
                  <span>
                    {plan.label}
                    {saving(plan) && (
                      <Badge variant="highlight" className="ml-2">
                        {saving(plan)}
                      </Badge>
                    )}
                  </span>
                  {plan.prepaidNote && <span className="text-small text-muted">{plan.prepaidNote}</span>}
                </span>
              }
            />
          ))}
        </div>
      ))}
      {value && <p className="text-small text-muted">{t('product.subscription.cancelAnytime')}</p>}
    </fieldset>
  );
}

/** The plans a product page offers (`Product.sellingPlanGroups`). */
export const SELLING_PLAN_GROUP_FRAGMENT = `#graphql
  fragment SellingPlanGroupFields on SellingPlanGroup {
    id
    name
    plans {
      id
      label
      prepaidNote
      priceAdjustment {
        type
        value
      }
      price {
        amount
        currencyCode
        formatted
      }
    }
  }
` as const;
