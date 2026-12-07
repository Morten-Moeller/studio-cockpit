import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { RouterProvider } from 'react-router/dom';
import { createAppRouter } from './app/router.tsx';
import { createI18n, detectLanguage } from './i18n/i18n.ts';

async function start(): Promise<void> {
  const { createWorker } = await import('@studio-cockpit/mock-api/browser');
  await createWorker().start({ onUnhandledFrame: 'bypass', quiet: true });

  const language = detectLanguage(navigator.languages);
  const i18n = await createI18n(language);
  document.documentElement.lang = language;

  const container = document.getElementById('root');
  if (container === null) {
    throw new Error('The element with the id "root" is missing in index.html.');
  }

  createRoot(container).render(
    <StrictMode>
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={new QueryClient()}>
          <RouterProvider router={createAppRouter()} />
        </QueryClientProvider>
      </I18nextProvider>
    </StrictMode>,
  );
}

await start();
