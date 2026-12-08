import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import { NOTE_TEXT_MAX } from '@studio-cockpit/schema';
import { useFormat } from '../../../i18n/format.ts';
import styles from './NotesWidget.module.css';

interface NoteEditorProps {
  label: string;
  labelHidden?: boolean;
  value: string;
  testId: string;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  autoFocusEnd?: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  children: ReactNode;
}

export function isBlank(text: string): boolean {
  return text.trim() === '';
}

function placeCursorAtEnd(element: HTMLTextAreaElement | null): void {
  if (element === null) {
    return;
  }
  element.focus();
  element.setSelectionRange(element.value.length, element.value.length);
}

export function NoteEditor({
  label,
  labelHidden = false,
  value,
  testId,
  textareaRef,
  autoFocusEnd = false,
  onChange,
  onSubmit,
  onCancel,
  children,
}: NoteEditorProps) {
  const { t } = useTranslation('widgets/notes');
  const { formatNumber } = useFormat();
  const textId = useId();
  const counterId = useId();
  const localRef = useRef<HTMLTextAreaElement>(null);
  const ref = textareaRef ?? localRef;

  useEffect(() => {
    if (autoFocusEnd) {
      placeCursorAtEnd(ref.current);
    }
  }, [autoFocusEnd, ref]);

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (!isBlank(value)) {
        onSubmit();
      }
    } else if (event.key === 'Escape' && onCancel !== undefined) {
      event.preventDefault();
      onCancel();
    }
  }

  return (
    <div className={styles.editor}>
      <label htmlFor={textId} className={labelHidden ? 'visually-hidden' : styles.label}>
        {label}
      </label>
      <textarea
        id={textId}
        ref={ref}
        className={styles.textarea}
        value={value}
        maxLength={NOTE_TEXT_MAX}
        rows={2}
        aria-describedby={counterId}
        data-testid={testId}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className={styles.editorFooter}>
        <span id={counterId} className={styles.counter} data-testid="widget-notes-counter">
          {t('counter', { length: formatNumber(value.length), max: formatNumber(NOTE_TEXT_MAX) })}
        </span>
        <div className={styles.editorActions}>{children}</div>
      </div>
    </div>
  );
}
