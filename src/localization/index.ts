// src/localization/index.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { I18nManager } from 'react-native';
import en from './en.json';
import ur from './ur.json';

type Language = 'en' | 'ur';
type Translations = typeof en;

const translations: Record<Language, Translations> = { en, ur };
const STORAGE_KEY = '@app_language';

export const initializeLanguage = async (): Promise<Language> => {
  try {
    const savedLang = await AsyncStorage.getItem(STORAGE_KEY) as Language;
    if (savedLang && (savedLang === 'en' || savedLang === 'ur')) {
      I18nManager.forceRTL(savedLang === 'ur');
      return savedLang;
    }
    return 'en';
  } catch (error) {
    console.error('Error loading language:', error);
    return 'en';
  }
};

export const setLanguage = async (lang: Language): Promise<void> => {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, lang);
    I18nManager.forceRTL(lang === 'ur');
  } catch (error) {
    console.error('Error saving language:', error);
  }
};

export const translate = (key: string, options?: Record<string, string>): string => {
  const currentLang = (global as any).__APP_LANGUAGE__ || 'en';
  const keys = key.split('.');
  let value: any = translations[currentLang as Language];
  
  for (const k of keys) {
    value = value?.[k];
    if (value === undefined) return key;
  }

  if (typeof value !== 'string') return key;

  if (options) {
    return Object.entries(options).reduce(
      (acc, [paramKey, paramValue]) => acc.replace(`{{${paramKey}}}`, paramValue),
      value
    );
  }

  return value;
};

// For LanguageContext to set current language globally
export const setCurrentLanguage = (lang: Language): void => {
  (global as any).__APP_LANGUAGE__ = lang;
};

export { en, ur };
export type { Language, Translations };