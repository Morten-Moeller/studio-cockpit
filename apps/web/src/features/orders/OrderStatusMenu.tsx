import { useTranslation } from 'react-i18next';
import { OrderStatus } from '@studio-cockpit/schema';
import { Menu } from '../../ui/Menu.tsx';
import { STATUS_KEYS } from './orderLabels.ts';
import styles from './OrderStatusMenu.module.css';
import { nextStatuses } from './statusTransitions.ts';

interface OrderStatusMenuProps {
  title: string;
  status: OrderStatus;
  onChange: (status: OrderStatus) => void;
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}

export function OrderStatusMenu({ title, status, onChange }: OrderStatusMenuProps) {
  const { t } = useTranslation('orders');

  return (
    <Menu
      triggerLabel={t('statusMenu.label', { title })}
      triggerContent={
        <span className={styles.icon}>
          <MoreIcon />
        </span>
      }
      triggerTestId="orders-status-menu"
      triggerClassName={styles.trigger}
      items={nextStatuses(status).map((next) => ({ value: next, label: t(STATUS_KEYS[next]) }))}
      onSelect={(value) => {
        const next = OrderStatus.safeParse(value);
        if (next.success) {
          onChange(next.data);
        }
      }}
    />
  );
}
