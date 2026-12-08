import '../../../test/uiSdk.ts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Suspense } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Note, Page } from '@studio-cockpit/schema';
import { getJson, sendJson } from '../../../api/http.ts';
import { createId } from '../../../api/id.ts';
import { createI18n } from '../../../i18n/i18n.ts';
import { server } from '../../../test/setup.ts';
import { ToastRegion } from '../../../ui/ToastRegion.tsx';
import NotesWidget from './NotesWidget.tsx';

const START = Date.parse('2026-12-08T09:00:00.000Z');
const MINUTE = 60_000;
const NOTES_KEY = ['notes', { sort: 'CREATED_AT', direction: 'DESC', pageSize: 100 }];

function serviceUnavailable() {
  return HttpResponse.json(
    {
      type: 'about:blank',
      title: 'Service Unavailable',
      status: 503,
      errorCode: 'SERVICE_UNAVAILABLE',
    },
    { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

const FAILURES = [
  { name: '503', respond: serviceUnavailable },
  { name: 'network error', respond: () => HttpResponse.error() },
];

async function seedNotes(texts: string[]): Promise<string[]> {
  vi.useFakeTimers({ toFake: ['Date'] });
  const ids: string[] = [];
  try {
    for (const [index, text] of texts.entries()) {
      const time = START + index * MINUTE;
      vi.setSystemTime(time);
      const id = createId(time);
      await sendJson(`/api/notes/${id}`, { method: 'PUT', body: { text } });
      ids.push(id);
    }
  } finally {
    vi.useRealTimers();
  }
  return ids;
}

async function renderWidget(): Promise<QueryClient> {
  const i18n = await createI18n('de');
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={null}>
          <NotesWidget />
        </Suspense>
        <ToastRegion />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return queryClient;
}

async function renderList(): Promise<QueryClient> {
  const queryClient = await renderWidget();
  await screen.findByTestId('widget-notes-list');
  return queryClient;
}

function shownTexts(): string[] {
  return screen.queryAllByTestId('widget-notes-text').map((element) => element.textContent ?? '');
}

function item(text: string): HTMLElement {
  const match = screen
    .getAllByTestId('widget-notes-item')
    .find((element) => within(element).queryByTestId('widget-notes-text')?.textContent === text);
  if (match === undefined) {
    throw new Error(`No note shows the text ${text}.`);
  }
  return match;
}

function newText(): HTMLTextAreaElement {
  return screen.getByTestId<HTMLTextAreaElement>('widget-notes-new-text');
}

async function storedTexts(): Promise<string[]> {
  const page = await getJson('/api/notes?direction=DESC&pageSize=100', Page(Note));
  return page.items.map((note) => note.text);
}

async function expectMessage(text: string): Promise<void> {
  expect(await screen.findAllByText(text)).not.toHaveLength(0);
}

function recordWrites(): string[] {
  const log: string[] = [];
  server.events.on('request:start', ({ request }) => {
    log.push(`start ${request.method}`);
  });
  server.events.on('response:mocked', ({ request }) => {
    log.push(`end ${request.method}`);
  });
  return log;
}

afterEach(() => {
  vi.useRealTimers();
  server.events.removeAllListeners();
});

describe('NotesWidget', () => {
  it('shows the newest note first', async () => {
    await seedNotes(['Erste', 'Zweite', 'Dritte']);
    const urls: string[] = [];
    server.events.on('request:start', ({ request }) => {
      urls.push(request.url);
    });

    const queryClient = await renderList();

    expect(shownTexts()).toEqual(['Dritte', 'Zweite', 'Erste']);
    expect(queryClient.getQueryData(NOTES_KEY)).toBeDefined();
    const url = new URL(urls[0] ?? '', 'http://localhost');
    expect(url.pathname).toBe('/api/notes');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      sort: 'CREATED_AT',
      direction: 'DESC',
      pageSize: '100',
    });
    expect(screen.queryByTestId('widget-notes-more')).toBeNull();
  });

  it('shows how many notes are hidden beyond the first hundred', async () => {
    await seedNotes(Array.from({ length: 101 }, (_, index) => `Notiz ${index + 1}`));

    await renderList();

    expect(screen.getAllByTestId('widget-notes-item')).toHaveLength(100);
    expect(screen.getByTestId('widget-notes-more').textContent).toBe('100 von 101 Notizen');
    expect(shownTexts()[0]).toBe('Notiz 101');
  });

  it('does not save a text of only spaces', async () => {
    const user = userEvent.setup();
    await seedNotes(['Erste']);
    const log = recordWrites();
    await renderList();

    await user.type(newText(), '   {Enter}');
    await user.click(screen.getByTestId('widget-notes-add'));

    expect(screen.getByTestId('widget-notes-add').getAttribute('aria-disabled')).toBe('true');
    expect(newText().value).toBe('   ');
    expect(log.filter((entry) => entry.includes('PUT'))).toEqual([]);
    expect(shownTexts()).toEqual(['Erste']);
  });

  it.each(FAILURES)('restores the state when creating fails: $name', async ({ respond }) => {
    const user = userEvent.setup();
    await seedNotes(['Erste']);
    server.use(http.put('/api/notes/:noteId', respond));
    await renderList();

    await user.type(newText(), 'Akkus laden{Enter}');

    await expectMessage('Die Notiz wurde nicht gespeichert.');
    await waitFor(() => expect(shownTexts()).toEqual(['Erste']));
    expect(newText().value).toBe('Akkus laden');
    expect(await storedTexts()).toEqual(['Erste']);
  });

  it.each(FAILURES)('restores the previous text when editing fails: $name', async ({ respond }) => {
    const user = userEvent.setup();
    await seedNotes(['Erste', 'Zweite']);
    server.use(http.put('/api/notes/:noteId', respond));
    await renderList();

    await user.click(within(item('Erste')).getByTestId('widget-notes-edit'));
    const field = screen.getByTestId('widget-notes-edit-text');
    await user.clear(field);
    await user.type(field, 'Geändert{Enter}');

    await expectMessage('Die Notiz wurde nicht gespeichert.');
    await waitFor(() => expect(shownTexts()).toEqual(['Zweite', 'Erste']));
  });

  it.each(FAILURES)(
    'shows a removed note again when removing fails: $name',
    async ({ respond }) => {
      const user = userEvent.setup();
      await seedNotes(['Erste', 'Zweite', 'Dritte']);
      server.use(http.delete('/api/notes/:noteId', respond));
      await renderList();

      await user.click(within(item('Zweite')).getByTestId('widget-notes-remove'));

      await expectMessage('Die Notiz wurde nicht entfernt.');
      await waitFor(() => expect(shownTexts()).toEqual(['Dritte', 'Zweite', 'Erste']));
    },
  );

  it('keeps an earlier successful change of another note', async () => {
    const user = userEvent.setup();
    await seedNotes(['Erste', 'Zweite']);
    await renderList();
    await user.click(within(item('Erste')).getByTestId('widget-notes-edit'));
    const field = screen.getByTestId('widget-notes-edit-text');
    await user.clear(field);
    await user.type(field, 'Gespeichert{Enter}');
    await waitFor(async () => expect(await storedTexts()).toContain('Gespeichert'));
    server.use(http.delete('/api/notes/:noteId', serviceUnavailable));

    await user.click(within(item('Zweite')).getByTestId('widget-notes-remove'));

    await expectMessage('Die Notiz wurde nicht entfernt.');
    await waitFor(() => expect(shownTexts()).toEqual(['Zweite', 'Gespeichert']));
  });

  it('treats a note that is already gone as removed', async () => {
    const user = userEvent.setup();
    const [, secondId] = await seedNotes(['Erste', 'Zweite']);
    await renderList();
    await sendJson(`/api/notes/${secondId ?? ''}`, { method: 'DELETE' });
    const log = recordWrites();

    await user.click(within(item('Zweite')).getByTestId('widget-notes-remove'));

    await waitFor(() =>
      expect(log.slice(log.lastIndexOf('end DELETE'))).toEqual([
        'end DELETE',
        'start GET',
        'end GET',
      ]),
    );
    expect(shownTexts()).toEqual(['Erste']);
  });

  it('sends writes in the order of input', async () => {
    const user = userEvent.setup();
    await seedNotes(['Erste', 'Zweite']);
    const log = recordWrites();
    await renderList();

    await user.type(newText(), 'Neu{Enter}');
    await user.click(within(item('Erste')).getByTestId('widget-notes-edit'));
    await user.type(screen.getByTestId('widget-notes-edit-text'), ' geändert{Enter}');
    await user.click(within(item('Zweite')).getByTestId('widget-notes-remove'));

    await waitFor(async () => expect(await storedTexts()).toEqual(['Neu', 'Erste geändert']));
    expect(log.filter((entry) => !entry.endsWith('GET'))).toEqual([
      'start PUT',
      'end PUT',
      'start PUT',
      'end PUT',
      'start DELETE',
      'end DELETE',
    ]);
  });

  it('reads the notes again after the last write', async () => {
    const user = userEvent.setup();
    await seedNotes(['Erste']);
    const log = recordWrites();
    await renderList();
    log.length = 0;

    await user.type(newText(), 'Neu{Enter}');
    await user.click(within(item('Erste')).getByTestId('widget-notes-remove'));

    await waitFor(() =>
      expect(log.slice(log.lastIndexOf('end DELETE'))).toEqual([
        'end DELETE',
        'start GET',
        'end GET',
      ]),
    );
    expect(shownTexts()).toEqual(['Neu']);
  });

  it('shows the error state and loads again on retry', async () => {
    const user = userEvent.setup();
    await seedNotes(['Erste']);
    server.use(http.get('/api/notes', serviceUnavailable, { once: true }));
    await renderWidget();

    const error = await screen.findByTestId('widget-notes-error');
    expect(screen.queryByTestId('widget-notes-list')).toBeNull();
    await user.click(within(error).getByTestId('widget-notes-retry'));

    await screen.findByTestId('widget-notes-list');
    expect(shownTexts()).toEqual(['Erste']);
    expect(screen.queryByTestId('widget-notes-error')).toBeNull();
  });

  it('keeps the list when reading again fails', async () => {
    await seedNotes(['Erste']);
    const queryClient = await renderList();
    server.use(http.get('/api/notes', serviceUnavailable));

    await queryClient.invalidateQueries();

    await waitFor(() => expect(queryClient.getQueryState(NOTES_KEY)?.status).toBe('error'));
    expect(shownTexts()).toEqual(['Erste']);
    expect(screen.queryByTestId('widget-notes-error')).toBeNull();
  });

  it('shows the empty state without notes', async () => {
    await renderWidget();

    const empty = await screen.findByTestId('widget-notes-empty');

    expect(empty.textContent).toContain('Noch keine Notizen');
    expect(screen.getByTestId('widget-notes-new-text')).toBeDefined();
  });
});
