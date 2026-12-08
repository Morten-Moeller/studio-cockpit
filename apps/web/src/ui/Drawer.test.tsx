import '../test/uiSdk.ts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { createI18n } from '../i18n/i18n.ts';
import { Drawer } from './Drawer.tsx';

function Example() {
  const [open, setOpen] = useState(false);
  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      trigger="Open"
      triggerTestId="open"
      title="Details"
      description="More about the entry."
    >
      <p>Text</p>
    </Drawer>
  );
}

async function renderDrawer() {
  const i18n = await createI18n('de');
  render(
    <I18nextProvider i18n={i18n}>
      <Example />
    </I18nextProvider>,
  );
}

describe('Drawer', () => {
  it('names the drawer by its title and closes with Escape', async () => {
    const user = userEvent.setup();
    await renderDrawer();
    const trigger = screen.getByTestId('open');

    await user.click(trigger);

    const drawer = await screen.findByRole('dialog', { name: 'Details' });
    expect(drawer.getAttribute('aria-modal')).toBe('true');
    expect(drawer.contains(document.activeElement)).toBe(true);
    expect(screen.getByTestId('ui-drawer-close').getAttribute('aria-label')).toBe('Schließen');

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
