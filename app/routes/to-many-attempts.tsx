import {data} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import type {Route} from './+types/to-many-attempts';
import {metaTranslator, privateMeta} from '~/lib/meta';
import {ButtonLink} from '~/components/ui/Button';

export const meta: Route.MetaFunction = ({matches}) => privateMeta(metaTranslator(matches)('tooManyAttempts.title'));

/**
 * /to-many-attempts — where the platform sends a visitor it throttled (its spelling): the store's page asking them to
 * wait, with the platform's status, 429.
 */
export function loader({context}: Route.LoaderArgs) {
  // Said to one visitor, for now: no cache keeps it.
  context.personal.mark('a throttled visitor');
  return data({}, {status: 429});
}

export default function TooManyAttempts() {
  const {t} = useTranslation();

  return (
    <div className="mx-auto flex max-w-form-page flex-col items-start gap-6 px-gutter py-10 md:px-gutter-md">
      <h1 className="text-title">{t('tooManyAttempts.title')}</h1>
      <p>{t('tooManyAttempts.text')}</p>
      <ButtonLink to="/">{t('tooManyAttempts.home')}</ButtonLink>
    </div>
  );
}
