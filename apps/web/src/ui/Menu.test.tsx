import '../test/uiSdk.ts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n/i18n.ts';
import { Menu } from './Menu.tsx';

const ITEMS = [
  { value: 'first', label: 'First' },
  { value: 'second', label: 'Second' },
];

async function renderMenu() {
  const onSelect = vi.fn<(value: string) => void>();
  const i18n = await createI18n('de');
  render(
    <I18nextProvider i18n={i18n}>
      <Menu
        triggerLabel="Change the value"
        triggerContent="Open"
        triggerTestId="open"
        items={ITEMS}
        onSelect={onSelect}
      />
    </I18nextProvider>,
  );
  return onSelect;
}

describe('Menu', () => {
  it('opens with a click and runs the chosen item', async () => {
    const user = userEvent.setup();
    const onSelect = await renderMenu();
    const trigger = screen.getByRole('button', { name: 'Change the value' });

    expect(screen.queryByTestId('ui-menu')).toBeNull();
    await user.click(trigger);

    const items = await screen.findAllByTestId('ui-menu-item');
    expect(items.map((item) => item.textContent)).toEqual(['First', 'Second']);
    expect(items.map((item) => item.getAttribute('data-value'))).toEqual(['first', 'second']);

    await user.click(items[1] as HTMLElement);

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('second');
    expect(screen.queryByTestId('ui-menu')).toBeNull();
  });

  it('moves through the items with the arrow keys and closes with escape', async () => {
    const user = userEvent.setup();
    const onSelect = await renderMenu();
    const trigger = screen.getByTestId('open');

    trigger.focus();
    await user.keyboard('{Enter}');

    const items = await screen.findAllByTestId('ui-menu-item');
    expect(document.activeElement).toBe(items[0]);

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(items[1]);

    await user.keyboard('{Escape}');

    expect(screen.queryByTestId('ui-menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(onSelect).not.toHaveBeenCalled();

    await user.keyboard('{Enter}');
    await screen.findAllByTestId('ui-menu-item');
    await user.keyboard('{ArrowDown}{Enter}');

    expect(onSelect).toHaveBeenCalledExactlyOnceWith('second');
    expect(document.activeElement).toBe(trigger);
  });
});
