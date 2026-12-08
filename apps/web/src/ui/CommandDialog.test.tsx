import '../test/uiSdk.ts';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n/i18n.ts';
import { CommandDialog, type CommandItemData } from './CommandDialog.tsx';

function Example({ onRun }: { onRun: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const select = (value: string) => () => {
    setOpen(false);
    onRun(value);
  };
  const items: CommandItemData[] = [
    { value: 'home', label: 'Go to home', onSelect: select('home') },
    { value: 'orders', label: 'Go to orders', onSelect: select('orders') },
    { value: 'help', label: 'Show help', keywords: ['keys'], onSelect: select('help') },
    ...(query.trim() === ''
      ? []
      : [{ value: 'search', label: `Search: ${query}`, pinned: true, onSelect: select('search') }]),
  ];
  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      trigger="Search"
      triggerTestId="open"
      shortcut="mod+k"
      shortcutDescription="Open the palette"
      title="Commands"
      inputLabel="Search a command"
      emptyText="Nothing found"
      items={items}
      query={query}
      onQueryChange={setQuery}
    />
  );
}

async function renderPalette() {
  const onRun = vi.fn<(value: string) => void>();
  const i18n = await createI18n('de');
  render(
    <I18nextProvider i18n={i18n}>
      <Example onRun={onRun} />
    </I18nextProvider>,
  );
  return onRun;
}

function itemTexts(): string[] {
  return screen
    .getAllByTestId('ui-command-item')
    .flatMap((item) => (item.hidden ? [] : [item.textContent ?? '']));
}

describe('CommandDialog', () => {
  it('filters the items by the input and runs the chosen item', async () => {
    const user = userEvent.setup();
    const onRun = await renderPalette();

    await user.click(screen.getByTestId('open'));

    const input = await screen.findByRole('combobox', { name: 'Search a command' });
    expect(document.activeElement).toBe(input);
    expect(itemTexts()).toEqual(['Go to home', 'Go to orders', 'Show help']);

    await user.type(input, 'ORD');

    await waitFor(() => {
      expect(itemTexts()).toEqual(['Go to orders', 'Search: ORD']);
    });

    await user.keyboard('{Enter}');

    expect(onRun).toHaveBeenCalledExactlyOnceWith('orders');
    expect(screen.queryByTestId('ui-command')).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId('open'));
  });

  it('finds an item by a keyword and closes with the close button', async () => {
    const user = userEvent.setup();
    await renderPalette();
    await user.click(screen.getByTestId('open'));
    const input = await screen.findByTestId('ui-command-input');

    await user.type(input, 'keys');
    await waitFor(() => {
      expect(itemTexts()).toEqual(['Show help', 'Search: keys']);
    });

    await user.click(screen.getByTestId('ui-dialog-close'));

    expect(screen.queryByTestId('ui-command')).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId('open'));
  });

  it('opens with the keyboard shortcut', async () => {
    const user = userEvent.setup();
    await renderPalette();

    await user.keyboard('{Control>}k{/Control}');

    expect(await screen.findByTestId('ui-command')).toBeDefined();
  });
});
