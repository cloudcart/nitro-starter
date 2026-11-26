import {Fragment} from 'react';
import {useTranslation} from '@cloudcart/nitrogen';
import {Field, type FormError, TextArea} from './FormFields';
import {StarIcon} from '~/components/ui/icons';
import {RequiredMark} from '~/components/ui/Field';

/**
 * A review form's fields: the stars, the title and the review, and the reviewer's name and e-mail when the store does
 * not know them — on the product page and on a campaign's review invitation, one form per line.
 */
export function ReviewFields({
  idPrefix = 'review',
  errors,
  askName = false,
  askEmail = false,
}: {
  /** Makes the stars' ids unique when a page has several forms. */
  idPrefix?: string;
  errors?: FormError[];
  askName?: boolean;
  askEmail?: boolean;
}) {
  const {t} = useTranslation();

  return (
    <>
      <fieldset>
        <legend className="text-small font-medium">
          {t('reviews.rating')}
          <RequiredMark />
        </legend>
        {/* Five down to one, laid out right to left: a checked star lights itself and every star after it in
            the markup — the lower ones, shown to its left. */}
        <div className="mt-2 flex w-fit flex-row-reverse justify-end gap-1 rounded-card has-focus-visible:ring-2 has-focus-visible:ring-accent">
          {[5, 4, 3, 2, 1].map((value) => (
            <Fragment key={value}>
              <input
                id={`${idPrefix}-rating-${value}`}
                type="radio"
                name="rating"
                value={value}
                required
                className="peer sr-only"
              />
              <label
                htmlFor={`${idPrefix}-rating-${value}`}
                className="cursor-pointer text-border peer-checked:text-foreground hover:text-muted"
              >
                <StarIcon aria-hidden="true" className="size-7" />
                <span className="sr-only">{t('reviews.stars', {count: value})}</span>
              </label>
            </Fragment>
          ))}
        </div>
      </fieldset>
      <Field label={t('reviews.reviewTitle')} name="title" required errors={errors} />
      <TextArea label={t('reviews.comment')} name="comment" required errors={errors} />
      {askName && <Field label={t('form.name')} name="authorName" required errors={errors} autoComplete="name" />}
      {askEmail && (
        <Field label={t('form.email')} name="authorEmail" type="email" required errors={errors} autoComplete="email" />
      )}
    </>
  );
}
