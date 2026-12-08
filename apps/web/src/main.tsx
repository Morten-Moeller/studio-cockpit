import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { RouterProvider } from 'react-router/dom';
import { createAppRouter } from './app/router.tsx';
import { UnsupportedBrowserScreen } from './app/UnsupportedBrowserScreen.tsx';
import { createI18n, initialLanguage, readStoredLanguage } from './i18n/i18n.ts';
import { applyColorScheme, readColorScheme } from './shell/colorScheme.ts';
import './styles/tokens.css';
import './styles/global.css';

async function startMockApi(): Promise<boolean> {
  try {
    const { createWorker } = await import('@studio-cockpit/mock-api/browser');
    await createWorker().start({ onUnhandledFrame: 'bypass', quiet: true });
    return true;
  } catch (error) {
    console.error('The mock API worker did not start.', error);
    return false;
  }
}

async function start(): Promise<void> {
  const language = initialLanguage(readStoredLanguage(), navigator.languages);
  const i18n = await createI18n(language);
  document.documentElement.lang = language;
  applyColorScheme(readColorScheme());

  const container = document.getElementById('root');
  if (container === null) {
    throw new Error('The element with the id "root" is missing in index.html.');
  }

  const isMockApiRunning = await startMockApi();

  createRoot(container).render(
    <StrictMode>
      <I18nextProvider i18n={i18n}>
        {isMockApiRunning ? (
          <QueryClientProvider client={new QueryClient()}>
            <RouterProvider router={createAppRouter()} />
          </QueryClientProvider>
        ) : (
          <UnsupportedBrowserScreen />
        )}
      </I18nextProvider>
    </StrictMode>,
  );
}

await start();
