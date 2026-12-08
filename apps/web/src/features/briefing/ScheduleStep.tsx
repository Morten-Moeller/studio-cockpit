import { useTranslation } from 'react-i18next';
import { BriefingField, type StepFieldsProps } from './BriefingField.tsx';

export function ScheduleStep({ raw, onChange, errorOf }: StepFieldsProps) {
  const { t } = useTranslation('briefing');

  return (
    <>
      <BriefingField
        name="title"
        kind="text"
        label={t('field.title')}
        value={raw.title}
        onChange={(value) => onChange('title', value)}
        error={errorOf('title')}
      />
      <BriefingField
        name="shootAt"
        kind="datetime"
        label={t('field.shootAt')}
        value={raw.shootAt}
        onChange={(value) => onChange('shootAt', value)}
        error={errorOf('shootAt')}
      />
      <BriefingField
        name="durationMinutes"
        kind="integer"
        label={t('field.durationMinutes')}
        description={t('field.durationDescription')}
        value={raw.durationMinutes}
        onChange={(value) => onChange('durationMinutes', value)}
        error={errorOf('durationMinutes')}
      />
      <BriefingField
        name="location"
        kind="text"
        label={t('field.location')}
        value={raw.location}
        onChange={(value) => onChange('location', value)}
        error={errorOf('location')}
      />
    </>
  );
}
