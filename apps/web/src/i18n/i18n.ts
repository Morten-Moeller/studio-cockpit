import i18next, { type i18n, type Resource, type ResourceLanguage } from 'i18next';
import { initReactI18next } from 'react-i18next';

export const LANGUAGES = ['de', 'en'] as const;

export type Language = (typeof LANGUAGES)[number];

export const FALLBACK_LANGUAGE: Language = 'de';

export const LANGUAGE_STORAGE_KEY = 'studio-cockpit.language';

const MESSAGE_PATH = /^\.\.\/(?:features\/)?(.+)\/messages\/([^/]+)\.json$/;

const modules = import.meta.glob<ResourceLanguage>('../**/messages/*.json', {
  eager: true,
  import: 'default',
});

function buildResources(): Resource {
  const resources: Resource = {};
  for (const [path, messages] of Object.entries(modules)) {
    const match = MESSAGE_PATH.exec(path);
    const namespace = match?.[1];
    const language = match?.[2];
    if (namespace === undefined || language === undefined) {
      continue;
    }
    resources[language] = { ...resources[language], [namespace]: messages };
  }
  return resources;
}

export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const primary = tag.toLowerCase().split('-')[0];
    const language = LANGUAGES.find((candidate) => candidate === primary);
    if (language !== undefined) {
      return language;
    }
  }
  return FALLBACK_LANGUAGE;
}

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((language) => language === value);
}

export function initialLanguage(stored: string | null, preferred: readonly string[]): Language {
  return isLanguage(stored) ? stored : detectLanguage(preferred);
}

export function readStoredLanguage(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export async function changeLanguage(instance: i18n, language: Language): Promise<void> {
  await instance.changeLanguage(language);
  document.documentElement.lang = language;
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    return;
  }
}

export async function createI18n(language: Language): Promise<i18n> {
  const instance = i18next.createInstance();
  await instance.use(initReactI18next).init({
    lng: language,
    fallbackLng: FALLBACK_LANGUAGE,
    resources: buildResources(),
    interpolation: { escapeValue: false },
  });
  return instance;
}
