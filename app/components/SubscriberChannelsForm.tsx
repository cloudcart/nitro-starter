import {Form} from 'react-router';
import {useTranslation} from '@cloudcart/nitrogen';
import {CheckboxField, FormStatus, type FormError} from '~/components/FormFields';
import {Button} from '~/components/ui/Button';
import {useSubmission} from '~/lib/action';

type Channel = {id: string; label: string; current: boolean; subscribed: boolean};

/**
 * A subscriber's channels as the store's unsubscribe link opens them: one checkbox each, ticked while subscribed; the
 * ones left unticked are unsubscribed when saved. A plain form post, so it works before the page's script has loaded.
 */
export function SubscriberChannelsForm({
  channels,
  result,
}: {
  channels: Channel[];
  result?: {ok: boolean; errors: FormError[]} | null;
}) {
  const {t} = useTranslation();
  const saving = useSubmission() !== null;

  return (
    <Form method="post" className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-small text-muted">{t('subscriber.channels.legend')}</legend>
        {channels.map((channel) => (
          // The checkbox's own state: the page's answer after a save renders it anew.
          <CheckboxField
            key={`${channel.id}-${String(channel.subscribed)}`}
            name="channel"
            value={channel.id}
            defaultChecked={channel.subscribed}
            label={
              <>
                {channel.label}
                {channel.current && channels.length > 1 && (
                  <span className="text-muted">
                    {t('format.separator')}
                    {t('subscriber.channels.current')}
                  </span>
                )}
              </>
            }
          />
        ))}
      </fieldset>
      <FormStatus message={result?.ok ? t('subscriber.channels.saved') : null} errors={result?.errors} fields={[]} />
      <Button type="submit" loading={saving} className="self-start">
        {t('subscriber.channels.save')}
      </Button>
    </Form>
  );
}
