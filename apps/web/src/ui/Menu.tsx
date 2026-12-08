import { MenuContent, MenuItem, MenuTrigger, Menu as SdkMenu } from '@ui-sdk/react/menu';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { classNames } from './classNames.ts';
import styles from './Menu.module.css';

export interface MenuItemData {
  value: string;
  label: string;
}

export interface MenuProps {
  triggerLabel: string;
  triggerContent: ReactNode;
  triggerTestId: string;
  triggerClassName?: string | undefined;
  items: readonly MenuItemData[];
  onSelect: (value: string) => void;
}

export function Menu({
  triggerLabel,
  triggerContent,
  triggerTestId,
  triggerClassName,
  items,
  onSelect,
}: MenuProps) {
  const { t } = useTranslation('ui');

  return (
    <SdkMenu
      onAction={(value) => {
        onSelect(value);
      }}
      pendingAnnouncement={t('pending')}
    >
      <MenuTrigger
        aria-label={triggerLabel}
        className={classNames(styles.trigger, triggerClassName)}
        data-testid={triggerTestId}
      >
        {triggerContent}
      </MenuTrigger>
      <MenuContent className={classNames(styles.content)} sideOffset={4} data-testid="ui-menu">
        {items.map((item) => (
          <MenuItem
            key={item.value}
            value={item.value}
            className={classNames(styles.item)}
            data-value={item.value}
            data-testid="ui-menu-item"
          >
            {item.label}
          </MenuItem>
        ))}
      </MenuContent>
    </SdkMenu>
  );
}
