import '../test/uiSdk.ts';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createI18n, type Language } from '../i18n/i18n.ts';
import { Button } from './Button.tsx';
import styles from './Button.module.css';

async function renderButton(element: React.ReactElement, language: Language = 'de') {
  const i18n = await createI18n(language);
  render(<I18nextProvider i18n={i18n}>{element}</I18nextProvider>);
}

function deferred() {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('Button', () => {
  it('renders a native button per variant', async () => {
    await renderButton(
      <>
        <Button variant="primary" data-testid="primary">
          Primary
        </Button>
        <Button data-testid="secondary">Secondary</Button>
      </>,
    );

    expect(styles.primary).toMatch(/primary/);
    expect(styles.secondary).toMatch(/secondary/);
    const primary = screen.getByTestId('primary');
    const secondary = screen.getByTestId('secondary');
    expect(primary.tagName).toBe('BUTTON');
    expect(primary.getAttribute('type')).toBe('button');
    expect(primary.classList.contains(styles.primary as string)).toBe(true);
    expect(primary.classList.contains(styles.secondary as string)).toBe(false);
    expect(secondary.tagName).toBe('BUTTON');
    expect(secondary.classList.contains(styles.secondary as string)).toBe(true);
    expect(secondary.classList.contains(styles.primary as string)).toBe(false);
  });

  it('stays pending while the action runs and ignores a second press', async () => {
    const user = userEvent.setup();
    const action = deferred();
    const onClick = vi.fn(() => action.promise);
    await renderButton(
      <Button onClick={onClick} data-testid="save">
        Save
      </Button>,
    );
    const button = screen.getByTestId('save');

    await user.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(button.hasAttribute('data-pending')).toBe(true);

    await user.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);

    await act(async () => {
      action.resolve();
      await action.promise;
    });

    expect(button.hasAttribute('data-pending')).toBe(false);
  });

  it.each([
    { language: 'de', announcement: 'Wird ausgeführt …' },
    { language: 'en', announcement: 'Working …' },
  ] as const)('announces the pending action in $language', async ({ language, announcement }) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    const action = deferred();
    await renderButton(
      <Button onClick={() => action.promise} data-testid="save">
        Save
      </Button>,
      language,
    );

    await user.click(screen.getByTestId('save'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });

    expect(document.body.textContent).toContain(announcement);

    await act(async () => {
      action.resolve();
      await action.promise;
    });
  });
});
