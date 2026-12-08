import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Note } from '@studio-cockpit/schema';
import { useFormat } from '../../../i18n/format.ts';
import { Button } from '../../../ui/Button.tsx';
import { EmptyState } from '../../../ui/EmptyState.tsx';
import { ErrorState } from '../../../ui/ErrorState.tsx';
import { Skeleton } from '../../../ui/Skeleton.tsx';
import { isBlank, NoteEditor } from './NoteEditor.tsx';
import { NoteItem } from './NoteItem.tsx';
import styles from './NotesWidget.module.css';
import { useNotes } from './useNotes.ts';

type FocusTarget = { kind: 'new' } | { kind: 'edit'; noteId: string } | undefined;

export default function NotesWidget() {
  const { t } = useTranslation('widgets/notes');
  const { formatNumber } = useFormat();
  const [newText, setNewText] = useState('');
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const newTextRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const focusTarget = useRef<FocusTarget>(undefined);
  const { query, pendingNoteIds, create, update, remove } = useNotes({
    onCreateFailed: (text) => setNewText((current) => (current === '' ? text : current)),
  });

  useEffect(() => {
    const target = focusTarget.current;
    if (target === undefined) {
      return;
    }
    focusTarget.current = undefined;
    if (target.kind === 'new') {
      newTextRef.current?.focus();
    } else {
      listRef.current
        ?.querySelector<HTMLElement>(
          `[data-note-id="${target.noteId}"] [data-testid="widget-notes-edit"]`,
        )
        ?.focus();
    }
  });

  const page = query.data;
  const isLoading = query.isPending || (query.isError && query.isFetching && page === undefined);

  function add(): void {
    if (isBlank(newText)) {
      return;
    }
    create(newText.trim());
    setNewText('');
    focusTarget.current = { kind: 'new' };
  }

  function save(note: Note, text: string): void {
    if (text !== note.text) {
      update(note, text);
    }
    setEditingId(undefined);
    focusTarget.current = { kind: 'edit', noteId: note.id };
  }

  function cancel(note: Note): void {
    setEditingId(undefined);
    focusTarget.current = { kind: 'edit', noteId: note.id };
  }

  function removeNote(note: Note, next: Note | undefined): void {
    if (editingId === note.id) {
      setEditingId(undefined);
    }
    remove(note);
    focusTarget.current = next === undefined ? { kind: 'new' } : { kind: 'edit', noteId: next.id };
  }

  if (isLoading) {
    return (
      <div className={styles.panel} data-testid="widget-notes-panel">
        <Skeleton label={t('loading')} testId="widget-notes-loading" />
      </div>
    );
  }

  if (page === undefined) {
    return (
      <div className={styles.panel} data-testid="widget-notes-panel">
        <ErrorState
          title={t('error.title')}
          text={t('error.text')}
          onRetry={() => query.refetch()}
          testId="widget-notes-error"
          retryTestId="widget-notes-retry"
        />
      </div>
    );
  }

  return (
    <div className={styles.panel} data-testid="widget-notes-panel">
      <NoteEditor
        label={t('newNote.label')}
        value={newText}
        testId="widget-notes-new-text"
        textareaRef={newTextRef}
        onChange={setNewText}
        onSubmit={add}
      >
        <Button
          variant="primary"
          disabled={isBlank(newText)}
          focusableWhenDisabled
          data-testid="widget-notes-add"
          onClick={() => {
            add();
          }}
        >
          {t('newNote.add')}
        </Button>
      </NoteEditor>
      {page.totalItems > page.items.length ? (
        <p className={styles.more} data-testid="widget-notes-more">
          {t('more', {
            shown: formatNumber(page.items.length),
            total: formatNumber(page.totalItems),
          })}
        </p>
      ) : null}
      {page.items.length === 0 ? (
        <EmptyState title={t('empty.title')} text={t('empty.text')} testId="widget-notes-empty" />
      ) : (
        <ul
          ref={listRef}
          className={styles.list}
          aria-label={t('list')}
          data-testid="widget-notes-list"
        >
          {page.items.map((note, index) => (
            <NoteItem
              key={note.id}
              note={note}
              isEditing={editingId === note.id}
              isBusy={pendingNoteIds.includes(note.id)}
              onEdit={(target) => setEditingId(target.id)}
              onSave={save}
              onCancel={cancel}
              onRemove={(target) => removeNote(target, page.items[index + 1])}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
