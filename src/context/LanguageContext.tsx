// src/context/LanguageContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import { I18nManager } from 'react-native';
import { 
  initializeLanguage, 
  setLanguage as saveLanguage, 
  translate, 
  setCurrentLanguage,
  Language 
} from '../localization';

interface LanguageContextType {
  language: Language;
  isRTL: boolean;
  changeLanguage: (lang: Language) => Promise<void>;
  t: (key: string, options?: Record<string, string>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('en');
  const [isRTL, setIsRTL] = useState(false);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    initLanguage();
  }, []);

  const initLanguage = async () => {
    const lang = await initializeLanguage();
    setLanguageState(lang);
    setCurrentLanguage(lang);
    setIsRTL(lang === 'ur');
    setIsReady(true);
  };

  const changeLanguage = async (lang: Language) => {
    await saveLanguage(lang);
    setLanguageState(lang);
    setCurrentLanguage(lang);
    setIsRTL(lang === 'ur');
  };

  const t = (key: string, options?: Record<string, string>): string => {
    return translate(key, options);
  };

  if (!isReady) return null;

  return (
    <LanguageContext.Provider value={{ language, isRTL, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
};