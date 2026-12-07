import i18next, { type i18n, type Resource, type ResourceLanguage } from 'i18next';
import { initReactI18next } from 'react-i18next';

export const LANGUAGES = ['de', 'en'] as const;

export type Language = (typeof LANGUAGES)[number];

export const FALLBACK_LANGUAGE: Language = 'de';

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
