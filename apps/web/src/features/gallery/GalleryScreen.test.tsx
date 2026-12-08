import '../../test/uiSdk.ts';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';
import { createI18n, type Language } from '../../i18n/i18n.ts';
import { toaster } from '../../ui/toast.ts';
import { ToastRegion } from '../../ui/ToastRegion.tsx';
import { GalleryScreen } from './GalleryScreen.tsx';

async function renderGallery(language: Language) {
  const i18n = await createI18n(language);
  render(
    <I18nextProvider i18n={i18n}>
      <GalleryScreen />
      <ToastRegion />
    </I18nextProvider>,
  );
}

function headings(): string[] {
  return screen.getAllByRole('heading').map((heading) => heading.textContent);
}

afterEach(() => {
  act(() => {
    toaster.dismiss();
  });
});

describe('GalleryScreen', () => {
  it.each([
    {
      language: 'de',
      headings: [
        'Bausteine',
        'Formular',
        'Dialog',
        'Drawer',
        'Meldung mit Rückgängig',
        'Ladezustand',
        'Fehlerzustand',
      ],
      fields: ['Name', 'E-Mail'],
      save: 'Speichern',
      dialog: 'Dialog öffnen',
      drawer: 'Drawer öffnen',
      remove: 'Hochzeit Berger entfernen',
      removed: 'Hochzeit Berger entfernt',
      undo: 'Rückgängig',
      retry: 'Erneut versuchen',
      skeleton: 'Beispielinhalt wird geladen …',
    },
    {
      language: 'en',
      headings: [
        'Components',
        'Form',
        'Dialog',
        'Drawer',
        'Notification with undo',
        'Loading state',
        'Error state',
      ],
      fields: ['Name', 'Email'],
      save: 'Save',
      dialog: 'Open dialog',
      drawer: 'Open drawer',
      remove: 'Remove Berger wedding',
      removed: 'Berger wedding removed',
      undo: 'Undo',
      retry: 'Try again',
      skeleton: 'Loading the example content …',
    },
  ] as const)('shows the texts in $language', async (expected) => {
    const user = userEvent.setup();
    await renderGallery(expected.language);

    expect(headings()).toEqual(expected.headings);
    for (const field of expected.fields) {
      expect(screen.getByRole('textbox', { name: field })).toBeDefined();
    }
    expect(screen.getByTestId('gallery-save').textContent).toBe(expected.save);
    expect(screen.getByTestId('gallery-dialog-open').textContent).toBe(expected.dialog);
    expect(screen.getByTestId('gallery-drawer-open').textContent).toBe(expected.drawer);
    expect(screen.getByTestId('gallery-retry').textContent).toBe(expected.retry);
    expect(screen.getByTestId('gallery-skeleton').textContent).toBe(expected.skeleton);
    expect(screen.getAllByTestId('gallery-list-item')).toHaveLength(3);

    await user.click(screen.getByRole('button', { name: expected.remove }));

    const toast = await screen.findByTestId('ui-toast');
    expect(toast.textContent).toContain(expected.removed);
    expect(within(toast).getByTestId('ui-toast-undo').textContent).toBe(expected.undo);
    expect(screen.getAllByTestId('gallery-list-item')).toHaveLength(2);
  });
});
