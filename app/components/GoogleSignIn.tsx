import {useRouteLoaderData} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import {GoogleSignInButton} from '@cloudcart/nitrogen-react';
import type {RootLoader} from '~/root';

/**
 * "Sign in with Google" under the sign-in and registration forms (T-711), as the store's own sign-in page offers it:
 * a divider, then Google's button in the store's language. Nothing on a store without the Google Connect app (the
 * root's `googleSignIn` is null).
 */
export function GoogleSignIn({text}: {text: 'signin_with' | 'signup_with'}) {
  const {t} = useTranslation();
  const root = useRouteLoaderData<RootLoader>('root');
  const settings = root?.googleSignIn;
  if (!settings) return null;

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-3 text-small text-muted">
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        {t('auth.or')}
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </p>
      {/* Google's button is 40 px high: the space is kept while its script loads, so the page does not move. */}
      <GoogleSignInButton
        settings={settings}
        text={text}
        locale={root?.header.localization.language.isoCode.toLowerCase()}
        className="h-10"
      />
    </div>
  );
}
