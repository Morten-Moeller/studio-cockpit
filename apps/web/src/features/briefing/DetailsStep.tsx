import { useTranslation } from 'react-i18next';
import { ShootType } from '@studio-cockpit/schema';
import { BriefingField, type FieldKind, type StepFieldsProps } from './BriefingField.tsx';
import { SHOOT_TYPE_FIELDS, type ShootTypeField } from './briefingSteps.ts';
import { FIELD_LABEL_KEYS } from './fieldMessages.ts';

const FIELD_KINDS: Record<ShootTypeField, FieldKind> = {
  personCount: 'integer',
  guestCount: 'integer',
  eventName: 'text',
  attendeeCount: 'integer',
  productCount: 'integer',
  roomCount: 'integer',
};

export function DetailsStep({ raw, onChange, errorOf }: StepFieldsProps) {
  const { t } = useTranslation('briefing');
  const shootType = ShootType.safeParse(raw.shootType);
  const typeFields = shootType.success ? SHOOT_TYPE_FIELDS[shootType.data] : [];

  return (
    <>
      {typeFields.map((field) => (
        <BriefingField
          key={field}
          name={field}
          kind={FIELD_KINDS[field]}
          label={t(FIELD_LABEL_KEYS[field])}
          value={raw[field]}
          onChange={(value) => onChange(field, value)}
          error={errorOf(field)}
        />
      ))}
      <BriefingField
        name="fee.amountMinor"
        kind="decimal"
        label={t('field.fee')}
        description={t('field.feeDescription')}
        value={raw['fee.amountMinor']}
        onChange={(value) => onChange('fee.amountMinor', value)}
        error={errorOf('fee.amountMinor')}
      />
      <BriefingField
        name="notes"
        kind="textarea"
        label={t('field.notes')}
        description={t('field.optional')}
        value={raw.notes}
        onChange={(value) => onChange('notes', value)}
        error={errorOf('notes')}
      />
    </>
  );
}
