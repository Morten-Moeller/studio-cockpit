import { useTranslation } from 'react-i18next';
import { ChoiceGroup, type StepFieldsProps } from './BriefingField.tsx';
import { SHOOT_TYPES } from './briefingSteps.ts';
import { SHOOT_TYPE_LABEL_KEYS } from './fieldMessages.ts';

export function ShootTypeStep({ raw, onChange, errorOf }: StepFieldsProps) {
  const { t } = useTranslation('briefing');

  return (
    <ChoiceGroup
      name="shootType"
      legend={t('field.shootType')}
      value={raw.shootType}
      onChange={(value) => onChange('shootType', value)}
      error={errorOf('shootType')}
      options={SHOOT_TYPES.map((shootType) => ({
        value: shootType,
        label: t(SHOOT_TYPE_LABEL_KEYS[shootType]),
        testId: `briefing-shoot-type-${shootType}`,
      }))}
    />
  );
}
