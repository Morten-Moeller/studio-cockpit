import '../test/uiSdk.ts';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { createI18n, type Language } from '../i18n/i18n.ts';
import { ShortcutHelp } from './ShortcutHelp.tsx';
import { useShortcut } from './shortcuts.ts';

function Example() {
  const [open, setOpen] = useState(false);
  useShortcut('mod+j', () => undefined, { description: 'Jump' });
  useShortcut('g', () => undefined, { description: 'Go' });
  useShortcut('x', () => undefined);
  return (
    <>
      <button type="button" data-testid="open" onClick={() => setOpen(true)}>
        open
      </button>
      <ShortcutHelp open={open} onOpenChange={setOpen} />
    </>
  );
}

async function renderHelp(language: Language) {
  const i18n = await createI18n(language);
  render(
    <I18nextProvider i18n={i18n}>
      <Example />
    </I18nextProvider>,
  );
}

function rows(): string[][] {
  return screen
    .getAllByTestId('ui-shortcut-item')
    .map((item) => [
      (within(item).getByRole('term').textContent ?? '').replace(/[\u2066\u2069]/g, ''),
      within(item).getByRole('definition').textContent ?? '',
    ]);
}

describe('ShortcutHelp', () => {
  it('lists the registered shortcuts', async () => {
    const user = userEvent.setup();
    await renderHelp('de');

    await user.click(screen.getByTestId('open'));

    const help = await screen.findByTestId('ui-shortcut-help');
    expect(within(help).getByRole('heading').textContent).toBe('Tastenkürzel');
    expect(rows()).toEqual([
      ['Strg+J', 'Jump'],
      ['G', 'Go'],
    ]);

    await user.keyboard('{Escape}');

    expect(screen.queryByTestId('ui-shortcut-help')).toBeNull();
  });

  it('names the control key in English', async () => {
    const user = userEvent.setup();
    await renderHelp('en');

    await user.click(screen.getByTestId('open'));

    await screen.findByTestId('ui-shortcut-help');
    expect(rows()[0]).toEqual(['Ctrl+J', 'Jump']);
  });
});
