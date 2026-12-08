import '../../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { Suspense } from 'react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { createDemo, createNetworkSimulator, type Demo } from '@studio-cockpit/mock-api/node';
import { DemoProvider } from '../../../api/demoContext.tsx';
import { createI18n } from '../../../i18n/i18n.ts';
import { ToastRegion } from '../../../ui/ToastRegion.tsx';
import NetworkSimulatorWidget from './NetworkSimulatorWidget.tsx';

const NOW = new Date('2026-12-08T09:00:00.000Z');

class FailingIDBFactory extends IDBFactory {
  override open(): IDBOpenDBRequest {
    throw new DOMException('The storage is not available.', 'UnknownError');
  }
}

function openOldVersion(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('studio-cockpit', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('meta');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('The old version did not open.'));
  });
}

async function renderWidget(): Promise<Demo> {
  const i18n = await createI18n('de');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const simulator = createNetworkSimulator({ random: () => 0.5, wait: () => Promise.resolve() });
  const demo = createDemo({ simulator, now: () => NOW });
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <DemoProvider demo={demo}>
          <Suspense fallback={null}>
            <NetworkSimulatorWidget />
          </Suspense>
          <ToastRegion />
        </DemoProvider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
  await screen.findByTestId('widget-network-simulator-panel');
  return demo;
}

function latency(): HTMLSelectElement {
  return screen.getByTestId<HTMLSelectElement>('widget-network-simulator-latency');
}

describe('NetworkSimulatorWidget', () => {
  it('saves a changed setting in the demo', async () => {
    const user = userEvent.setup();
    const demo = await renderWidget();

    await user.selectOptions(latency(), '500');
    await user.click(screen.getByRole('switch', { name: 'Offline' }));

    await waitFor(() =>
      expect(demo.readNetworkSettings()).toEqual({
        latencyMs: 500,
        errorRatePercent: 0,
        offline: true,
      }),
    );
    expect(latency().value).toBe('500');
    expect(screen.getByRole('switch', { name: 'Offline' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('restores the previous value when saving fails', async () => {
    const user = userEvent.setup();
    const demo = await renderWidget();
    globalThis.indexedDB = new FailingIDBFactory();

    await user.selectOptions(latency(), '500');

    expect(await screen.findAllByText('Die Einstellung wurde nicht gespeichert.')).not.toHaveLength(
      0,
    );
    await waitFor(() => expect(latency().value).toBe('0'));
    expect(demo.readNetworkSettings().latencyMs).toBe(0);
  });

  it('keeps the dialog open when the reset fails', async () => {
    const user = userEvent.setup();
    await renderWidget();
    globalThis.indexedDB = new FailingIDBFactory();

    await user.click(screen.getByTestId('widget-network-simulator-reset'));
    const dialog = await screen.findByTestId('ui-dialog');
    await user.click(within(dialog).getByTestId('widget-network-simulator-reset-confirm'));

    expect(await screen.findAllByText('Die Demo wurde nicht zurückgesetzt.')).not.toHaveLength(0);
    expect(screen.getByTestId('ui-dialog')).toBeDefined();
    expect(screen.queryByText('Die Demo wurde zurückgesetzt.')).toBeNull();
  });

  it('disables the reset while a mutation runs', async () => {
    const user = userEvent.setup();
    const demo = await renderWidget();
    const oldVersion = await openOldVersion();

    await user.selectOptions(latency(), '1000');
    await user.click(screen.getByTestId('widget-network-simulator-reset'));
    const dialog = await screen.findByTestId('ui-dialog');
    const confirm = within(dialog).getByTestId<HTMLButtonElement>(
      'widget-network-simulator-reset-confirm',
    );
    expect(confirm.disabled).toBe(true);

    oldVersion.close();

    await waitFor(() => expect(confirm.disabled).toBe(false));
    expect(demo.readNetworkSettings().latencyMs).toBe(1000);
  });
});
