import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Note } from '@studio-cockpit/schema';
import { Button } from '../../../ui/Button.tsx';
import { isBlank, NoteEditor } from './NoteEditor.tsx';
import styles from './NotesWidget.module.css';

const EXCERPT_LENGTH = 40;

export function noteExcerpt(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > EXCERPT_LENGTH ? `${line.slice(0, EXCERPT_LENGTH).trimEnd()}…` : line;
}

interface NoteItemProps {
  note: Note;
  isEditing: boolean;
  isBusy: boolean;
  onEdit: (note: Note) => void;
  onSave: (note: Note, text: string) => void;
  onCancel: (note: Note) => void;
  onRemove: (note: Note) => void;
}

export function NoteItem({
  note,
  isEditing,
  isBusy,
  onEdit,
  onSave,
  onCancel,
  onRemove,
}: NoteItemProps) {
  const { t } = useTranslation('widgets/notes');
  const [draft, setDraft] = useState(note.text);
  const excerpt = noteExcerpt(note.text);

  function save(): void {
    if (!isBlank(draft)) {
      onSave(note, draft.trim());
    }
  }

  return (
    <li
      className={styles.item}
      data-testid="widget-notes-item"
      data-note-id={note.id}
      aria-busy={isBusy ? 'true' : undefined}
    >
      {isEditing ? (
        <NoteEditor
          label={t('editText.label', { excerpt })}
          labelHidden
          value={draft}
          testId="widget-notes-edit-text"
          autoFocusEnd
          onChange={setDraft}
          onSubmit={save}
          onCancel={() => onCancel(note)}
        >
          <Button
            variant="primary"
            disabled={isBlank(draft)}
            focusableWhenDisabled
            aria-label={t('save.label', { excerpt })}
            data-testid="widget-notes-save"
            onClick={() => {
              save();
            }}
          >
            {t('save.text')}
          </Button>
          <Button
            aria-label={t('cancel.label', { excerpt })}
            data-testid="widget-notes-cancel"
            onClick={() => {
              onCancel(note);
            }}
          >
            {t('cancel.text')}
          </Button>
        </NoteEditor>
      ) : (
        <>
          <p className={styles.text} data-testid="widget-notes-text">
            {note.text}
          </p>
          <div className={styles.actions}>
            <Button
              aria-label={t('edit.label', { excerpt })}
              data-testid="widget-notes-edit"
              onClick={() => {
                setDraft(note.text);
                onEdit(note);
              }}
            >
              {t('edit.text')}
            </Button>
            <Button
              aria-label={t('remove.label', { excerpt })}
              data-testid="widget-notes-remove"
              onClick={() => {
                onRemove(note);
              }}
            >
              {t('remove.text')}
            </Button>
          </div>
        </>
      )}
    </li>
  );
}
