import type {MappedProductOptions} from '@cloudcart/nitrogen';
import {type CurrencyFormat, moneyWithFormat} from '@cloudcart/nitrogen-react';
import type {ProductFragment, ProductQuantityTierFragment} from 'storefrontapi.generated';
import {quantityWithin} from '~/lib/variants';

/** A card of the quantity tiers: a tier of the store's, or one piece at the variant's own price before the first. */
export type TierChoice = {
  min: number;
  max: number | null;
  tier: ProductQuantityTierFragment | null;
  /** The tier that saves the most, when more than one card is offered. */
  best: boolean;
};

type Variant = ProductFragment['selectedOrFirstAvailableVariant'];

/**
 * What the product form offers of the chosen variant's quantity tiers (T-544): each tier not below the least the
 * variant is sold in and, when the first starts above one piece and the variant sells from one, one piece at its own
 * price first. Every such tier: a storefront knows whether a variant is in stock, not how many there are (T-848); an
 * add past the stock gets the cart's warning, which says how many. While another variant than the one the page loaded
 * is on its way, the loaded one's, which the form shows dimmed (`tiersPending`): the cards stay where they are until
 * the new figures come, and the page does not jump (the user, T-545). Where cards are offered the page shows no price
 * of its own.
 */
export function tierChoices(
  product: Pick<ProductFragment, 'selectedOrFirstAvailableVariant'>,
  chosen: Variant,
): TierChoice[] {
  const loaded = product.selectedOrFirstAvailableVariant;
  if (!loaded || !chosen) return [];
  const {minimum} = quantityWithin(chosen, 1);
  const tiers = loaded.quantityDiscounts.filter((tier) => (tier.maxQuantity ?? Infinity) >= minimum);
  if (!tiers.length) return [];
  const choices: TierChoice[] = tiers.map((tier) => ({
    min: tier.minQuantity,
    max: tier.maxQuantity ?? null,
    tier,
    best: false,
  }));
  if (minimum === 1 && choices[0].min > 1) choices.unshift({min: 1, max: choices[0].min - 1, tier: null, best: false});
  // The largest saving, the last of equals (the cheaper piece); worth a mark only beside another card.
  const best = choices.reduce<TierChoice | null>(
    (top, choice) => ((choice.tier?.percentOff ?? 0) >= (top?.tier?.percentOff ?? 1) ? choice : top),
    null,
  );
  if (best && choices.length > 1) best.best = true;
  return choices;
}

/**
 * The variants the buyer set for pieces 2… (T-545, T-549), in their places — one list for every card, each card
 * showing as many as it holds, so a choice stays whatever card is chosen; piece #1 is the page's variant.
 */
export type PieceChoice = (string | undefined)[];

/** Nothing set: every piece is the page's variant. */
export const NO_PIECES: PieceChoice = [];

/**
 * Whether the variant is chosen in the tier cards (T-547): the cards are shown — the variant is for sale and has
 * tiers the buyer can reach — and the product has more than one variant. The option buttons then give way to the
 * chosen card's selects.
 */
export function choosesInTiers(
  product: Pick<ProductFragment, 'selectedOrFirstAvailableVariant'>,
  options: MappedProductOptions[],
  chosen: Variant,
): boolean {
  return (
    Boolean(chosen?.availableForSale) &&
    options.some((option) => option.optionValues.length > 1) &&
    tierChoices(product, chosen).length > 0
  );
}

/**
 * The first `count` pieces: #1 the page's variant, then those set; a piece not set is #1's.
 */
export function cardPieces(choice: PieceChoice, first: string, count: number): string[] {
  return Array.from({length: count}, (_, index) => (index === 0 ? first : (choice[index - 1] ?? first)));
}

/**
 * The variant of each piece when the variant is chosen in the cards (`choosesInTiers`): as many as the quantity
 * (`cardPieces`). Null otherwise: every piece is the page's variant, one line.
 */
export function tierPieces(
  product: Pick<ProductFragment, 'selectedOrFirstAvailableVariant'>,
  options: MappedProductOptions[],
  chosen: Variant,
  quantity: number,
  choice: PieceChoice,
): string[] | null {
  if (!chosen || !choosesInTiers(product, options, chosen)) return null;
  return cardPieces(choice, chosen.id, quantityWithin(chosen, quantity).amount);
}

/** The choice with piece `index` (1 for #2…) set to a variant, the other pieces as they were. */
export function choosePiece(choice: PieceChoice, index: number, variantId: string): PieceChoice {
  const next = [...choice];
  next[index - 1] = variantId;
  return next;
}

/** The tier card a quantity falls in: the last tier for every quantity above it. */
export function chosenTier(choices: TierChoice[], quantity: number): TierChoice | undefined {
  return choices.find((choice) => quantity >= choice.min && quantity <= (choice.max ?? Infinity));
}

/**
 * Whether a card's pieces cost other than the card's own figures — the page's loaded variant's tier at its least: they
 * are of another variant, mix variants, or are more than the card's least.
 */
export function piecesNeedSum(ids: string[], least: number, loaded: string): boolean {
  return ids.length !== least || ids.some((id) => id !== loaded);
}

type Money = {amount: string; currencyCode: string};
type PricedVariant = {
  id: string;
  price: Money;
  quantityDiscounts: {minQuantity: number; price: Money; compareAtPrice?: Money | null}[];
};

/**
 * What a card's pieces cost in the cart, summed from the store's per-piece prices by the cart's rule (Q-58):
 * every piece of the product counts toward the tier, each at its own variant's highest tier the count reaches, below
 * the first at the variant's own price. The price before: a tier's (the variant's before its own discount), below the
 * first tier the variant's as the page shows it (`before`). The saving — a badge and "You save" — only when a piece
 * reached a tier: below every tier a card shows its price over the one before, as one piece's does. Written in the
 * store's money format; null until the variants and the format are known.
 */
export function piecesFigures<V extends PricedVariant>(
  ids: string[],
  variants: V[] | null,
  format: CurrencyFormat | null,
  before: (variant: V) => Money | null | undefined,
) {
  if (!variants || !format) return null;
  const cents = (money: Money) => Math.round(Number(money.amount) * 100);
  let total = 0;
  let regular = 0;
  let currency = '';
  let tiered = false;
  for (const id of ids) {
    const variant = variants.find((known) => known.id === id);
    if (!variant) return null;
    const tier = variant.quantityDiscounts.filter((reached) => reached.minQuantity <= ids.length).at(-1);
    const price = tier ? tier.price : variant.price;
    tiered ||= Boolean(tier);
    total += cents(price);
    regular += cents((tier ? tier.compareAtPrice : before(variant)) ?? price);
    currency = price.currencyCode;
  }
  const money = (amount: number) => moneyWithFormat(amount / 100, currency as never, format);
  const saves = regular > total;
  return {
    // A piece's price, as a tier gives it: the pieces' average when they cost differently.
    price: money(Math.round(total / ids.length)),
    totalPrice: money(total),
    compareAtTotalPrice: saves ? money(regular) : null,
    percentOff: saves && tiered ? Math.round(100 - (total / regular) * 100) || null : null,
    totalSaving: saves && tiered ? money(regular - total) : null,
  };
}

/** The pieces as cart lines: one a variant with how many pieces it has, in the order the variants first come. */
export function piecesByVariant(ids: string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts];
}

/** Whether the tiers shown are another variant's, the one the page loaded, while `variantId`'s are on their way. */
export function tiersPending(product: Pick<ProductFragment, 'selectedOrFirstAvailableVariant'>, variantId?: string) {
  return Boolean(variantId && product.selectedOrFirstAvailableVariant?.id !== variantId);
}

type PieceVariant = {
  id: string;
  availableForSale: boolean;
  selectedOptions: {name: string; value: string}[];
};

const valueOf = (variant: PieceVariant, name: string) => variant.selectedOptions.find((o) => o.name === name)?.value;

/**
 * The variant a piece takes when one of its options is set to `value`: of the variants with that value the buyer can
 * take (in stock, or to order: `availableForSale`), the one with the most of the piece's other values; the first on a
 * tie. None when no such variant has the value.
 */
export function pieceVariant<V extends PieceVariant>(
  variants: V[],
  from: V,
  option: string,
  value: string,
): V | undefined {
  const kept = (variant: PieceVariant) =>
    from.selectedOptions.filter((o) => o.name !== option && valueOf(variant, o.name) === o.value).length;
  let best: V | undefined;
  for (const variant of variants) {
    if (valueOf(variant, option) !== value || !(variant.id === from.id || variant.availableForSale)) continue;
    if (!best || kept(variant) > kept(best)) best = variant;
  }
  return best;
}
