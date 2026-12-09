/**
 * What the two addresses the store's checkout page asks answer (`/auth/checkout/sign-in/{code}`,
 * `/auth/checkout/sign-out/{code}`): no page, only whether this session followed — 204, or 403 for a code that is used,
 * expired, or was made for another browser's cart or another customer (not a 404, which server.ts would first look up
 * among the merchant's redirects). The checkout's page asks them in the buyer's browser and reads nothing but that; no
 * cache or search engine keeps an address that carries a code.
 */
export function checkoutSessionAnswer(followed: boolean): Response {
  return new Response(null, {
    status: followed ? 204 : 403,
    headers: {'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex'},
  });
}
