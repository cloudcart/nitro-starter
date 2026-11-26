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
 * On by default; turn it off when the merchant does not want it (asked in the design). It shows only while the store has
 * the Google Connect app, and Google draws it only on a domain CloudCart's Google client lists: to use it, contact
 * CloudCart's support with the storefront's domain, so CloudCart adds it.
 */
export const GOOGLE_ONE_TAP_ENABLED = true;

/**
 * The "Sign in with Google" button under the sign-in and registration forms (`app/components/GoogleSignIn.tsx`).
 *
 * On by default; turn it off when the merchant does not want it. Like the prompt, it shows only while the store has the
 * Google Connect app, and Google draws it only on a domain CloudCart's Google client lists: the same request to
 * CloudCart's support covers both.
 */
export const GOOGLE_SIGN_IN_BUTTON_ENABLED = true;
