import type {Route} from './+types/auth.google';

const PRIVATE = {'Cache-Control': 'private, no-store'};

/**
 * /auth/google — Google's sign-in prompt (`<GoogleOneTap>` in the root, T-710). `GET` answers this visitor's nonce for
 * the prompt, kept in the session; nothing reaches the API.
 */
export async function loader({context}: Route.LoaderArgs) {
  if (await context.customerAccount.isLoggedIn()) return Response.json({nonce: null}, {headers: PRIVATE});
  return Response.json({nonce: context.customerAccount.googleSignInNonce()}, {headers: PRIVATE});
}

/**
 * `POST` the prompt's `credential`: the visitor is signed in, or — for an e-mail the store has no customer for — sent
 * to the registration page with Google's e-mail and names kept in the session.
 */
export async function action({request, context}: Route.ActionArgs) {
  const form = await request.formData();
  const credential = form.get('credential');
  if (typeof credential !== 'string' || credential === '') {
    return Response.json({status: 'refused'}, {status: 400, headers: PRIVATE});
  }

  const {customerUserErrors, registration} = await context.customerAccount.signInWithGoogle(credential);
  if (registration) return Response.json({status: 'register', registerPath: '/auth/register'}, {headers: PRIVATE});
  return Response.json({status: customerUserErrors.length ? 'refused' : 'signed-in'}, {headers: PRIVATE});
}
