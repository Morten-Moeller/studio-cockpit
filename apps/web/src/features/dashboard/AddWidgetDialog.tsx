import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WidgetType, type WidgetPlacement } from '@studio-cockpit/schema';
import { Button } from '../../ui/Button.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import styles from './DashboardScreen.module.css';
import { useWidgetTitle, widgetTestId } from './widgetTitles.ts';

interface AddWidgetDialogProps {
  widgets: readonly WidgetPlacement[];
  onAdd: (type: WidgetType) => void;
}

export function AddWidgetDialog({ widgets, onAdd }: AddWidgetDialogProps) {
  const { t } = useTranslation('dashboard');
  const titleOf = useWidgetTitle();
  const [isOpen, setOpen] = useState(false);
  const present = new Set(widgets.map((widget) => widget.type));
  const missing = WidgetType.options.filter((type) => !present.has(type));

  function add(type: WidgetType) {
    setOpen(false);
    onAdd(type);
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={setOpen}
      trigger={t('add.trigger')}
      triggerTestId="dashboard-add"
      title={t('add.title')}
      description={t('add.description')}
    >
      {missing.length === 0 ? (
        <p className={styles.addNone} data-testid="dashboard-add-none">
          {t('add.none')}
        </p>
      ) : (
        <ul className={styles.addList}>
          {missing.map((type) => (
            <li key={type}>
              <Button
                onClick={() => add(type)}
                data-testid={`dashboard-add-option-${widgetTestId(type)}`}
              >
                {titleOf(type)}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
