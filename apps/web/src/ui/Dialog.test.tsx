import '../test/uiSdk.ts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';
import { createI18n, type Language } from '../i18n/i18n.ts';
import { Dialog } from './Dialog.tsx';

function Example() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      trigger="Open"
      triggerTestId="open"
      title="Set a title"
      description="The title shows on the screen."
      footer={
        <button type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
      }
    >
      <input aria-label="Title" data-testid="input" />
    </Dialog>
  );
}

async function renderDialog(language: Language = 'de') {
  const i18n = await createI18n(language);
  render(
    <I18nextProvider i18n={i18n}>
      <Example />
    </I18nextProvider>,
  );
}

describe('Dialog', () => {
  it('names the dialog by its title and closes with Escape', async () => {
    const user = userEvent.setup();
    await renderDialog();
    const trigger = screen.getByTestId('open');

    await user.click(trigger);

    const dialog = await screen.findByRole('dialog', { name: 'Set a title' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByTestId('ui-dialog-close').getAttribute('aria-label')).toBe('Schließen');
    expect(document.activeElement).toBe(screen.getByTestId('input'));

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes with the close button and names it in English', async () => {
    const user = userEvent.setup();
    await renderDialog('en');

    await user.click(screen.getByTestId('open'));
    const close = await screen.findByRole('button', { name: 'Close' });
    await user.click(close);

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
