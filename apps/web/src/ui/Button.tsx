import { Button as SdkButton } from '@ui-sdk/react/button';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './Button.module.css';
import { classNames } from './classNames.ts';

export type ButtonVariant = 'primary' | 'secondary';

type ButtonProps = Omit<ComponentProps<typeof SdkButton>, 'className' | 'pendingAnnouncement'> & {
  variant?: ButtonVariant;
  className?: string;
};

export function buttonClassName(variant: ButtonVariant, className?: string): string {
  return classNames(styles.button, styles[variant], className);
}

export function Button({ variant = 'secondary', className, ...props }: ButtonProps) {
  const { t } = useTranslation('ui');

  return (
    <SdkButton
      {...props}
      className={buttonClassName(variant, className)}
      pendingAnnouncement={t('pending')}
    />
  );
}
