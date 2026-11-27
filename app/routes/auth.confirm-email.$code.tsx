import {type AnalyticsRouteHandle, useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/auth.confirm-email.$code';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {signInByLink} from '~/lib/sign-in-link.server';
import {signInPath} from '~/lib/urls';
import {ButtonLink} from '~/components/ui/Button';

/** The code is a key: analytics reports the page with it masked, and the marketing pixels get nothing (B-390). */
export const handle = {analytics: {private: true}} satisfies AnalyticsRouteHandle;

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('auth.linkTitle'));

/**
 * /auth/confirm-email/{code} — the link in the store's e-mail confirmation message: it confirms the e-mail and signs
 * the customer in at once, with no second code, then the account.
 */
export async function loader({params, context}: Route.LoaderArgs) {
  return signInByLink(context, 'CONFIRM_EMAIL', params.code);
}

/**
 * What a link that signed no one in shows: the store's words, and sign-in by code — or, for a visitor already signed in
 * (the link opened again after it signed them in), that they are, and the way to the account.
 */
export default function SignInLinkRefused({loaderData}: Route.ComponentProps) {
  const {t} = useTranslation();

  if (loaderData.signedIn) {
    return (
      <div className="mx-auto flex max-w-form-page flex-col items-start gap-6 px-gutter py-10 md:px-gutter-md">
        <h1 className="text-title">{t('auth.linkSignedInTitle')}</h1>
        <p className="text-muted">{t('auth.linkSignedInText')}</p>
        <ButtonLink to="/account">{t('auth.linkAccount')}</ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-form-page flex-col items-start gap-6 px-gutter py-10 md:px-gutter-md">
      <h1 className="text-title">{t('auth.linkTitle')}</h1>
      {loaderData.message && <p>{loaderData.message}</p>}
      <p className="text-muted">{t('auth.linkText')}</p>
      <ButtonLink to={signInPath()}>{t('auth.linkSignIn')}</ButtonLink>
    </div>
  );
}
