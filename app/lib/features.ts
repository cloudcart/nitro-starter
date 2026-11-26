/**
 * Product comparison: the compare button on the product page and the `/compare` page, which shows the chosen products
 * side by side, one row for each of their properties (`productComparison`).
 *
 * Off by default. Turn it on only for a store whose products have properties to compare: the characteristics their
 * categories give them (`Product.properties`), such as size, power or material. Without them the table has no rows —
 * only the products' pictures, titles and prices — and compares nothing. While it is off, `/compare` is not found.
 */
export const COMPARE_ENABLED = false;

/**
 * Google's sign-in prompt ("One Tap"): the visitor's Google accounts in the page's corner, one tap to sign in
 * (`<GoogleOneTap>` in the root, on every page for a visitor who is not signed in).
 *
 * Off by default: it is the merchant's choice, asked in the design. The "Sign in with Google" button on the sign-in and
 * registration pages does not depend on it — both show only while the store has the Google Connect app, and Google
 * draws them only on a domain CloudCart's Google client lists.
 */
export const GOOGLE_ONE_TAP_ENABLED = false;
