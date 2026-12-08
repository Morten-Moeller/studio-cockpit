import {
  shortcuts,
  useShortcut as useSdkShortcut,
  useShortcutHint as useSdkShortcutHint,
} from '@ui-sdk/react/shortcuts';
import { useTranslation } from 'react-i18next';

export interface ShortcutOptions {
  description?: string;
  allowInInput?: boolean;
}

export interface ShortcutHint {
  text: string;
  ariaKeyshortcuts: string;
}

export interface ListedShortcut {
  keys: string;
  hint: string;
  description: string;
}

const CONTROL_KEY = /\bCtrl\b/g;

export function localizeHint(text: string, controlName: string): string {
  return text.replace(CONTROL_KEY, controlName);
}

export function useShortcut(
  keys: string | null,
  handler: (event: KeyboardEvent) => void,
  options: ShortcutOptions = {},
): void {
  useSdkShortcut(keys, handler, options);
}

export function useShortcutHint(keys: string): ShortcutHint {
  const { t } = useTranslation('ui');
  const hint = useSdkShortcutHint(keys);
  return {
    text: localizeHint(hint.text, t('shortcut.control')),
    ariaKeyshortcuts: hint.ariaKeyshortcuts,
  };
}

export function listShortcuts(controlName: string): ListedShortcut[] {
  return shortcuts
    .list()
    .flatMap(({ keys, hint, description }) =>
      description === undefined || description === ''
        ? []
        : [{ keys, hint: localizeHint(hint, controlName), description }],
    );
}
