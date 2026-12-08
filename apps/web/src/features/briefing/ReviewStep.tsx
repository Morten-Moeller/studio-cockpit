import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { BriefingDraftValues } from '@studio-cockpit/schema';
import { useFormat } from '../../i18n/format.ts';
import { Button } from '../../ui/Button.tsx';
import styles from './Briefing.module.css';
import { SHOOT_TYPE_FIELDS, STEPS, type FieldName, type StepKey } from './briefingSteps.ts';
import { customerQuery } from './draftQueries.ts';
import { FIELD_LABEL_KEYS, SHOOT_TYPE_LABEL_KEYS, STEP_LABEL_KEYS } from './fieldMessages.ts';

interface ReviewStepProps {
  values: BriefingDraftValues;
  onEdit: (step: number) => void;
}

interface ReviewRow {
  field: FieldName;
  value: string | undefined;
}

export function ReviewStep({ values, onEdit }: ReviewStepProps) {
  const { t } = useTranslation('briefing');
  const format = useFormat();
  const customerId = values.customer?.kind === 'EXISTING' ? (values.customer.customerId ?? '') : '';
  const customer = useQuery({ ...customerQuery(customerId), enabled: customerId !== '' });

  const customerName =
    values.customer?.kind === 'NEW' ? values.customer.name : (customer.data?.name ?? undefined);
  const typeFields = values.shootType === undefined ? [] : SHOOT_TYPE_FIELDS[values.shootType];
  const number = (value: number | undefined) =>
    value === undefined ? undefined : format.formatNumber(value);

  const sections: { step: StepKey; rows: ReviewRow[] }[] = [
    {
      step: 'shootType',
      rows: [
        {
          field: 'shootType',
          value:
            values.shootType === undefined ? undefined : t(SHOOT_TYPE_LABEL_KEYS[values.shootType]),
        },
      ],
    },
    {
      step: 'customer',
      rows: [
        { field: 'customer.name', value: customerName },
        ...(values.customer?.kind === 'NEW'
          ? [
              { field: 'customer.email' as const, value: values.customer.email },
              { field: 'customer.phone' as const, value: values.customer.phone },
            ]
          : []),
      ],
    },
    {
      step: 'schedule',
      rows: [
        { field: 'title', value: values.title },
        {
          field: 'shootAt',
          value: values.shootAt === undefined ? undefined : format.formatDateTime(values.shootAt),
        },
        {
          field: 'durationMinutes',
          value:
            values.durationMinutes === undefined
              ? undefined
              : t('review.minutes', {
                  count: values.durationMinutes,
                  formattedCount: format.formatNumber(values.durationMinutes),
                }),
        },
        { field: 'location', value: values.location },
      ],
    },
    {
      step: 'details',
      rows: [
        ...typeFields.map((field) => ({
          field,
          value: field === 'eventName' ? values.eventName : number(values[field]),
        })),
        {
          field: 'fee.amountMinor',
          value:
            values.fee?.amountMinor === undefined
              ? undefined
              : format.formatCurrency({ amountMinor: values.fee.amountMinor, currency: 'EUR' }),
        },
        { field: 'notes', value: values.notes },
      ],
    },
  ];

  return (
    <div className={styles.review} data-testid="briefing-review">
      {sections.map(({ step, rows }) => {
        const stepIndex = STEPS.indexOf(step);
        const section = t(STEP_LABEL_KEYS[step]);
        return (
          <section key={step} className={styles.reviewSection} aria-label={section}>
            <div className={styles.reviewHeader}>
              <h3 className={styles.reviewTitle}>{section}</h3>
              <Button
                onClick={() => onEdit(stepIndex)}
                aria-label={t('review.editLabel', { section })}
                data-testid="briefing-review-edit"
                data-step={stepIndex}
              >
                {t('review.edit')}
              </Button>
            </div>
            <dl className={styles.reviewList}>
              {rows.map((row) => (
                <div key={row.field} className={styles.reviewRow}>
                  <dt>{t(FIELD_LABEL_KEYS[row.field])}</dt>
                  <dd>
                    {row.value === undefined || row.value === '' ? t('review.empty') : row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        );
      })}
    </div>
  );
}
