import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../ui/Button.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import { Drawer } from '../../ui/Drawer.tsx';
import { ErrorState } from '../../ui/ErrorState.tsx';
import { Field } from '../../ui/Field.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import { showToast } from '../../ui/toast.ts';
import { ExampleList } from './ExampleList.tsx';
import styles from './GalleryScreen.module.css';

export function GalleryScreen() {
  const { t } = useTranslation('gallery');
  const [isDialogOpen, setDialogOpen] = useState(false);
  const [dialogValue, setDialogValue] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [isDrawerOpen, setDrawerOpen] = useState(false);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    showToast({ title: t('form.saved') });
  }

  function changeDialog(open: boolean) {
    if (open) {
      setDialogValue('');
    }
    setDialogOpen(open);
  }

  function apply() {
    setResult(dialogValue);
    setDialogOpen(false);
  }

  return (
    <div className={styles.screen} data-testid="gallery-screen">
      <h1 data-testid="gallery-title">{t('title')}</h1>
      <p className={styles.intro}>{t('intro')}</p>

      <section className={styles.section} aria-labelledby="gallery-form-heading">
        <h2 id="gallery-form-heading">{t('form.heading')}</h2>
        <form className={styles.form} onSubmit={save} data-testid="gallery-form">
          <Field
            name="name"
            label={t('form.name.label')}
            description={t('form.name.description')}
            errors={{ valueMissing: t('form.name.valueMissing') }}
            required
            autoComplete="name"
            data-testid="gallery-name"
          />
          <Field
            name="email"
            type="email"
            label={t('form.email.label')}
            description={t('form.email.description')}
            errors={{ typeMismatch: t('form.email.typeMismatch') }}
            autoComplete="email"
            data-testid="gallery-email"
          />
          <div>
            <Button type="submit" variant="primary" data-testid="gallery-save">
              {t('form.save')}
            </Button>
          </div>
        </form>
      </section>

      <section className={styles.section} aria-labelledby="gallery-dialog-heading">
        <h2 id="gallery-dialog-heading">{t('dialog.heading')}</h2>
        <Dialog
          open={isDialogOpen}
          onOpenChange={changeDialog}
          trigger={t('dialog.open')}
          triggerTestId="gallery-dialog-open"
          title={t('dialog.title')}
          description={t('dialog.description')}
          footer={
            <>
              <Button onClick={() => setDialogOpen(false)} data-testid="gallery-dialog-cancel">
                {t('dialog.cancel')}
              </Button>
              <Button variant="primary" onClick={apply} data-testid="gallery-dialog-apply">
                {t('dialog.apply')}
              </Button>
            </>
          }
        >
          <Field
            name="title"
            label={t('dialog.field.label')}
            description={t('dialog.field.description')}
            value={dialogValue}
            onValueChange={(value) => setDialogValue(value)}
            data-testid="gallery-dialog-input"
          />
        </Dialog>
        <p data-testid="gallery-dialog-result">
          {result === null ? t('dialog.noResult') : t('dialog.result', { value: result })}
        </p>
      </section>

      <section className={styles.section} aria-labelledby="gallery-drawer-heading">
        <h2 id="gallery-drawer-heading">{t('drawer.heading')}</h2>
        <Drawer
          open={isDrawerOpen}
          onOpenChange={setDrawerOpen}
          trigger={t('drawer.open')}
          triggerTestId="gallery-drawer-open"
          title={t('drawer.title')}
          description={t('drawer.description')}
          footer={
            <Button
              variant="primary"
              onClick={() => setDrawerOpen(false)}
              data-testid="gallery-drawer-done"
            >
              {t('drawer.done')}
            </Button>
          }
        >
          <p className={styles.text}>{t('drawer.text')}</p>
        </Drawer>
      </section>

      <section className={styles.section} aria-labelledby="gallery-list-heading">
        <h2 id="gallery-list-heading">{t('list.heading')}</h2>
        <ExampleList />
      </section>

      <section className={styles.section} aria-labelledby="gallery-skeleton-heading">
        <h2 id="gallery-skeleton-heading">{t('skeleton.heading')}</h2>
        <Skeleton label={t('skeleton.label')} testId="gallery-skeleton" />
      </section>

      <section className={styles.section} aria-labelledby="gallery-error-heading">
        <h2 id="gallery-error-heading">{t('error.heading')}</h2>
        <ErrorState
          title={t('error.title')}
          text={t('error.text')}
          onRetry={() => showToast({ title: t('error.retried') })}
          testId="gallery-error"
          retryTestId="gallery-retry"
        />
      </section>
    </div>
  );
}
