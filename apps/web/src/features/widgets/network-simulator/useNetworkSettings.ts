import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { NetworkSettings } from '@studio-cockpit/mock-api/browser';
import { useDemo } from '../../../api/demoContext.tsx';
import { showToast } from '../../../ui/toast.ts';

const SETTINGS_KEY = ['network-settings'] as const;

interface UpdateVariables {
  next: NetworkSettings;
  previous: NetworkSettings;
}

export function useNetworkSettings() {
  const { t } = useTranslation('widgets/network-simulator');
  const demo = useDemo();
  const queryClient = useQueryClient();

  const query = useSuspenseQuery({
    queryKey: SETTINGS_KEY,
    queryFn: () => demo.readNetworkSettings(),
  });

  const mutation = useMutation({
    mutationKey: SETTINGS_KEY,
    scope: { id: 'network-settings' },
    mutationFn: ({ next }: UpdateVariables) => demo.updateNetworkSettings(next),
    onError: (_error, { previous }) => {
      queryClient.setQueryData(SETTINGS_KEY, previous);
      showToast({ title: t('saveFailed') });
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: SETTINGS_KEY }) <= 1) {
        void queryClient.invalidateQueries();
      }
    },
  });

  function update(change: Partial<NetworkSettings>): void {
    void queryClient.cancelQueries({ queryKey: SETTINGS_KEY });
    const previous = queryClient.getQueryData<NetworkSettings>(SETTINGS_KEY) ?? query.data;
    const next: NetworkSettings = { ...previous, ...change };
    queryClient.setQueryData(SETTINGS_KEY, next);
    mutation.mutate({ next, previous });
  }

  return { settings: query.data, update };
}
