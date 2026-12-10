import {type ReactNode, Suspense, useEffect, useId, useRef, useState} from 'react';
import {Await, Link, useFetcher} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import {AffinityWhyProvider, Money, useAffinityOrder, useAutoLoad} from '@cloudcart/nitrogen-react';
import type {ProductExtrasQuery} from 'storefrontapi.generated';
import {CreditDrawer, ProviderLogo, ZeroInterest} from '~/components/CreditDrawer';
import {PRODUCT_GRID_CLASSES} from '~/components/ProductGrid';
import {ProductItem, ProductItemPlaceholder} from '~/components/ProductItem';
import {SectionHeading} from '~/components/SectionHeading';
import {Button} from '~/components/ui/Button';
import {ChevronRightIcon} from '~/components/ui/icons';
import {describeProductItem} from '~/lib/affinity';
import {storePath} from '~/lib/urls';
import type {clientLoader as productExtrasLoader} from '~/routes/product-extras.$handle';
import type {loader as relatedProductsLoader} from '~/routes/related-products';

/** A product's extras as its page has them: streamed with its document, asked as it opened, or none yet. */
export type Extras = Promise<ProductExtrasQuery | null> | ProductExtrasQuery | null | undefined;

/**
 * The extras a product page shows: those its document streamed, else — a page opened in the browser, whose route data
 * leaves them out — asked as the page opens, and again for each variant chosen (`routes/product-extras.$handle.tsx`).
 * `options` are the shown variant's options, as a query (`Color=Red&Size=M`).
 */
export function useProductExtras(streamed: Extras, handle: string, options: string): Extras {
  const {load, data} = useFetcher<typeof productExtrasLoader>();
  const address = `/product-extras/${encodeURIComponent(handle)}${options ? `?${options}` : ''}`;
  // Once an address: the effect runs again when nothing changed (React's strict mode).
  const askedRef = useRef<string | null>(null);
  useEffect(() => {
    if (streamed !== undefined || askedRef.current === address) return;
    askedRef.current = address;
    void load(address);
  }, [streamed, load, address]);
  return streamed !== undefined ? streamed : data?.extras;
}

/** A quiet panel of the info column with its title: the store's own shops. */
function ExtraPanel({title, children}: {title: string; children: ReactNode}) {
  return (
    <section className="rounded-card bg-surface px-4 py-3">
      <h2 className="text-subheading">{title}</h2>
      <ul className="mt-1 divide-y divide-border">{children}</ul>
    </section>
  );
}

/**
 * Buying on credit or in instalments, under the product's price: each provider the store works with as its logo, with
 * its lowest monthly payment and its term. A provider opens the side panel on it (`CreditDrawer`), where the buyer
 * picks a provider and a plan and buys one piece of the variant with it; with more than one provider, a button under
 * them opens it too. It arrives with the extras, after the product, so it opens by height rather than at once.
 * `line` is the page's variant, for the cart until the store's answers: the offers are bought only while they are for
 * it, not for a variant the buyer has just left.
 */
export function CreditOffers({extras, line}: {extras: Extras; line?: {id: string}}) {
  const {t} = useTranslation();
  const [opened, setOpened] = useState(false);
  // The provider the panel shows: the one last opened or chosen there, kept while it closes.
  const [provider, setProvider] = useState<string | null>(null);
  const open = (handle: string) => {
    setProvider(handle);
    setOpened(true);
  };

  return (
    <Suspense>
      <Await resolve={extras} errorElement={null}>
        {(data) => {
          const variant = data?.product?.selectedOrFirstAvailableVariant;
          // The API leaves out a provider with no plan for this amount, so every offer has one.
          const offers = variant?.creditOffers ?? [];
          if (!variant || !offers.length) return null;
          const current = line?.id === variant.id;

          return (
            // The column's gap folds in with it: taken back by the margin, given inside the fold.
            <div className="-mt-6 grid grid-rows-[1fr] transition-[grid-template-rows] duration-200 ease-linear starting:grid-rows-[0fr]">
              <div className="min-h-0 overflow-hidden">
                <section className="mt-6">
                  <h2 className="text-small text-muted">{t('product.instalments')}</h2>
                  <ul className="divide-y divide-border">
                    {offers.map((offer) => {
                      // sf gives the plans lowest monthly payment first, and never none (B-226).
                      const cheapest = offer.plans[0]!;
                      return (
                        <li key={offer.provider.handle}>
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            disabled={!current}
                            onClick={() => open(offer.provider.handle)}
                            className="group flex w-full cursor-pointer items-center gap-3 py-2.5 text-left disabled:cursor-default"
                          >
                            <span className="flex h-6 min-w-0 flex-1 items-center">
                              <ProviderLogo offer={offer} height={24} />
                            </span>
                            <ZeroInterest plan={cheapest} />
                            <span className="shrink-0 text-small">
                              <Money data={cheapest.monthlyPayment}>
                                {(amount) => (
                                  <span className="font-medium">{t('product.instalmentMonthly', {amount})}</span>
                                )}
                              </Money>
                              <span className="text-muted">
                                {' · '}
                                {t('product.instalmentMonths', {count: cheapest.months})}
                              </span>
                            </span>
                            <ChevronRightIcon
                              aria-hidden="true"
                              className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                            />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {offers.length > 1 && (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      disabled={!current}
                      onClick={() => open(provider ?? offers[0]!.provider.handle)}
                      className="inline-link mt-1 inline-flex items-center gap-0.5 text-small disabled:cursor-default"
                    >
                      {t('product.credit.compare')}
                      <ChevronRightIcon aria-hidden="true" className="size-3.5" />
                    </button>
                  )}
                </section>
              </div>
              {current && (
                <CreditDrawer
                  // Another variant starts from the first plan.
                  key={variant.id}
                  open={opened}
                  onClose={() => setOpened(false)}
                  offers={offers}
                  handle={provider ?? offers[0]!.provider.handle}
                  onHandleChange={setProvider}
                  variantId={variant.id}
                  price={variant.price}
                  line={line}
                />
              )}
            </div>
          );
        }}
      </Await>
    </Suspense>
  );
}

/** The store's own shops that have the product now: whether each has it, never how many. */
export function StoreAvailability({extras}: {extras: Extras}) {
  const {t} = useTranslation();

  return (
    <Suspense>
      <Await resolve={extras} errorElement={null}>
        {(data) => {
          const stores = (data?.product?.stockByStore ?? []).filter((stock) => stock.available);
          if (!stores.length) return null;

          return (
            <ExtraPanel title={t('product.inStores')}>
              {stores.map(({store}) => (
                <li key={store.id} className="flex items-center justify-between gap-3 py-2.5">
                  {store.urlHandle ? (
                    <Link to={storePath(store.urlHandle)} className="font-medium">
                      {store.name}
                    </Link>
                  ) : (
                    <span className="font-medium">{store.name}</span>
                  )}
                  {store.city && <span className="text-small text-muted">{store.city}</span>}
                </li>
              ))}
            </ExtraPanel>
          );
        }}
      </Await>
    </Suspense>
  );
}

/** The most products "You may also like" shows: four steps of two rows of four, a desktop's (T-667). */
export const RELATED_MAX = 32;

/** How many times "You may also like" shows two more rows by itself, before "Load more" waits for a click. */
const RELATED_AUTO_PAGES = 3;

/** No products: one array, so the order of an empty answer is not worked out again. */
const NONE: never[] = [];

/** Two rows of card placeholders at any width: the 5th and 6th from three a row, the 7th and 8th from four. */
const PLACEHOLDERS = ['', '', '', '', 'hidden md:block', 'hidden md:block', 'hidden lg:block', 'hidden lg:block'];

/**
 * "You may also like": the products nearest to this one by the meaning of its text (`SIMILAR`), without its linked
 * products, which the info column's carousel shows (T-550, T-667) — its category's for a product without a text vector.
 * Nothing is asked until the visitor nears it (the user: resources are spent on what the visitor goes to see): two rows
 * of card placeholders hold its place, so nothing below moves when the products come. One answer, up to `RELATED_MAX`,
 * shown two rows at a time, as many as the grid lays out: three more steps by themselves as the visitor nears the end,
 * then "Load more" waits for a click, so the footer can be reached. Nothing when there is no product to show.
 */
export function RelatedProducts({
  handle,
  price,
  instead = false,
}: {
  handle: string;
  /** The product's own price: the list is ordered around it, ±30 %, for the visitor (T-679). */
  price: number;
  /** A sold-out product's: "Instead of this", products that can take its place (`ALTERNATIVE`). */
  instead?: boolean;
}) {
  const {t} = useTranslation();
  const titleId = useId();
  const fetcher = useFetcher<typeof relatedProductsLoader>();
  const [rows, setRows] = useState(0);
  const answered = fetcher.data !== undefined;
  // One list for every visitor, in this visitor's order once the page has hydrated: their categories, brand and price
  // first, their size first within each (T-679).
  const all = useAffinityOrder(fetcher.data?.related ?? NONE, describeProductItem, {price});
  const gridRef = useRef<HTMLUListElement>(null);
  // Two more rows at the columns the grid has at this width.
  const showMore = () => {
    const grid = gridRef.current;
    const columns = (grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length : 0) || 4;
    setRows((shown) => shown + 2 * columns);
  };
  const products = all.slice(0, rows);
  const hasMore = answered && products.length < all.length;
  const busy = fetcher.state !== 'idle';

  // The answer as the section nears the viewport; then two more rows as "Load more" does.
  const sectionRef = useRef<HTMLElement>(null);
  useAutoLoad(sectionRef, {
    load: () => {
      showMore();
      void fetcher.load(`/related-products?${new URLSearchParams({handle, ...(instead && {instead: '1'})})}`);
    },
    limit: 1,
    paused: answered || busy,
  });
  const moreRef = useRef<HTMLButtonElement>(null);
  const {restart} = useAutoLoad(moreRef, {load: showMore, limit: RELATED_AUTO_PAGES, paused: !hasMore});

  if (answered && !products.length) return null;

  return (
    <section ref={sectionRef} aria-labelledby={titleId} aria-busy={busy || undefined}>
      <SectionHeading id={titleId} title={t(instead ? 'product.related.instead' : 'product.related.alsoLike')} />
      {/* Ordered for the visitor: each card says why while the Affinity overlay is on (T-681). */}
      <AffinityWhyProvider value={{price}}>
        <ul ref={gridRef} className={`grid gap-x-4 gap-y-8 ${PRODUCT_GRID_CLASSES}`}>
          {answered
            ? products.map((product) => (
                <li key={product.id}>
                  <ProductItem product={product} loading="lazy" />
                </li>
              ))
            : PLACEHOLDERS.map((shown, index) => (
                // eslint-disable-next-line @eslint-react/no-array-index-key -- placeholders: a place each, nothing else
                <li key={index} aria-hidden="true" className={shown}>
                  <ProductItemPlaceholder />
                </li>
              ))}
        </ul>
      </AffinityWhyProvider>
      {hasMore && (
        <div className="mt-10 flex justify-center">
          <Button
            ref={moreRef}
            variant="secondary"
            onClick={() => {
              restart();
              showMore();
            }}
          >
            {t('listing.loadMore')}
          </Button>
        </div>
      )}
    </section>
  );
}
