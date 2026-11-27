import { I18n } from 'i18n-js';
import { getLocales } from 'expo-localization';
import { de } from './de';
import { en } from './en';

export const i18n = new I18n({ de, en });
i18n.enableFallback = true;
i18n.defaultLocale = 'de';
const device = getLocales()[0]?.languageCode ?? 'de';
i18n.locale = device === 'en' ? 'en' : 'de';

export function setLocale(locale: 'de' | 'en') {
  i18n.locale = locale;
}

export const t = (key: string, opts?: Record<string, unknown>) => i18n.t(key, opts);
export const tArr = (key: string): string[] => i18n.t(key) as unknown as string[];
