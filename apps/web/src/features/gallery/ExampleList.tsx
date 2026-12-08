import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../ui/Button.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { showToast } from '../../ui/toast.ts';
import styles from './GalleryScreen.module.css';

const EXAMPLES = [
  { id: 'wedding', labelKey: 'list.items.wedding' },
  { id: 'portrait', labelKey: 'list.items.portrait' },
  { id: 'product', labelKey: 'list.items.product' },
] as const;

type ExampleId = (typeof EXAMPLES)[number]['id'];

export function ExampleList() {
  const { t } = useTranslation('gallery');
  const [removed, setRemoved] = useState<ReadonlySet<ExampleId>>(new Set());
  const visible = EXAMPLES.filter((example) => !removed.has(example.id));

  function remove(id: ExampleId, name: string) {
    setRemoved((current) => new Set(current).add(id));
    showToast({
      title: t('list.removed', { name }),
      undo: () =>
        setRemoved((current) => {
          const next = new Set(current);
          next.delete(id);
          return next;
        }),
    });
  }

  if (visible.length === 0) {
    return (
      <EmptyState
        title={t('list.empty.title')}
        text={t('list.empty.text')}
        testId="gallery-empty"
        action={
          <Button
            variant="primary"
            onClick={() => setRemoved(new Set())}
            data-testid="gallery-restore"
          >
            {t('list.empty.restore')}
          </Button>
        }
      />
    );
  }

  return (
    <ul className={styles.list} data-testid="gallery-list">
      {visible.map(({ id, labelKey }) => {
        const name = t(labelKey);
        return (
          <li key={id} className={styles.listItem} data-testid="gallery-list-item">
            <span>{name}</span>
            <Button
              aria-label={t('list.removeLabel', { name })}
              onClick={() => remove(id, name)}
              data-testid="gallery-remove"
            >
              {t('list.remove')}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
