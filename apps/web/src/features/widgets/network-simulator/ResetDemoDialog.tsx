import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDemo } from '../../../api/demoContext.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Dialog } from '../../../ui/Dialog.tsx';
import { showToast } from '../../../ui/toast.ts';

export function ResetDemoDialog() {
  const { t } = useTranslation('widgets/network-simulator');
  const demo = useDemo();
  const queryClient = useQueryClient();
  const runningMutations = useIsMutating();
  const [isOpen, setOpen] = useState(false);

  const mutation = useMutation({
    mutationFn: () => demo.reset(),
    onSuccess: () => {
      setOpen(false);
      showToast({ title: t('reset.done') });
      void queryClient.invalidateQueries();
    },
    onError: () => {
      showToast({ title: t('reset.failed') });
    },
  });

  return (
    <Dialog
      open={isOpen}
      onOpenChange={setOpen}
      trigger={t('reset.trigger')}
      triggerTestId="widget-network-simulator-reset"
      title={t('reset.title')}
      description={t('reset.description')}
      footer={
        <>
          <Button
            variant="primary"
            disabled={runningMutations > 0}
            onClick={() => mutation.mutate()}
            data-testid="widget-network-simulator-reset-confirm"
          >
            {t('reset.confirm')}
          </Button>
          <Button
            onClick={() => setOpen(false)}
            data-testid="widget-network-simulator-reset-cancel"
          >
            {t('reset.cancel')}
          </Button>
        </>
      }
    />
  );
}
