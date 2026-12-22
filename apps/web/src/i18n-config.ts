import i18next from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import Backend from "i18next-http-backend";
import { initReactI18next } from "react-i18next";

export type Lang = {
  code: Intl.Locale["language"];
  name: string;
  flag: string;
  region?: Intl.Locale["region"];
};

export type LangCode = Lang["code"];

export const supportedLanguages: Lang[] = [
  { code: "be", name: "Беларуская", flag: "🇧🇾" },
  { code: "bg", name: "Български", flag: "🇧🇬" },
  { code: "cs", name: "Čeština", flag: "🇨🇿" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "fi", name: "Suomi", flag: "🇫🇮" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "hu", name: "Magyar", flag: "🇭🇺" },
  { code: "it", name: "Italiano", flag: "🇮🇹" },
  { code: "ja", name: "日本語", flag: "🇯🇵" },
  { code: "ko", name: "한국어", flag: "🇰🇷" },
  { code: "nl", name: "Nederlands", flag: "🇳🇱" },
  { code: "pl", name: "Polski", flag: "🇵🇱" },
  { code: "pt-BR", name: "Português (Brasil)", flag: "🇧🇷", region: "BR" },
  { code: "pt-PT", name: "Português (Portugal)", flag: "🇵🇹", region: "PT" },
  { code: "ru", name: "Русский", flag: "🇷🇺" },
  { code: "sv", name: "Svenska", flag: "🇸🇪" },
  { code: "tr", name: "Türkçe", flag: "🇹🇷" },
  { code: "uk", name: "Українська", flag: "🇺🇦" },
  { code: "vi", name: "Tiếng Việt", flag: "🇻🇳" },
  { code: "zh-CN", name: "中文 (简体)", flag: "🇨🇳", region: "CN" },
  { code: "zh-TW", name: "中文 (繁體)", flag: "🇹🇼", region: "TW" },
];

export const FALLBACK_LANGUAGE_CODE: LangCode = "en";

i18next
  .use(Backend)
  .use(initReactI18next)
  .use(LanguageDetector)
  .init({
    backend: {
      // With this setup, {{lng}} will correctly resolve to 'en-US', 'fi-FI', etc.
      loadPath: "/i18n/locales/{{lng}}/{{ns}}.json",
    },
    react: {
      useSuspense: true,
    },
    // React escapes rendered text already; escaping here too would show
    // node names like "Bob's" as "Bob&#39;s".
    interpolation: {
      escapeValue: false,
    },
    nonExplicitSupportedLngs: true,
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
    },
    fallbackLng: {
      default: [FALLBACK_LANGUAGE_CODE],
      be: ["be-BY", FALLBACK_LANGUAGE_CODE],
      bg: ["bg-BG", FALLBACK_LANGUAGE_CODE],
      cs: ["cs-CZ", FALLBACK_LANGUAGE_CODE],
      de: ["de-DE", FALLBACK_LANGUAGE_CODE],
      es: ["es-ES", FALLBACK_LANGUAGE_CODE],
      fi: ["fi-FI", FALLBACK_LANGUAGE_CODE],
      fr: ["fr-FR", FALLBACK_LANGUAGE_CODE],
      hu: ["hu-HU", FALLBACK_LANGUAGE_CODE],
      it: ["it-IT", FALLBACK_LANGUAGE_CODE],
      ja: ["ja-JP", FALLBACK_LANGUAGE_CODE],
      ko: ["ko-KR", FALLBACK_LANGUAGE_CODE],
      nl: ["nl-NL", FALLBACK_LANGUAGE_CODE],
      pl: ["pl-PL", FALLBACK_LANGUAGE_CODE],
      ru: ["ru-RU", FALLBACK_LANGUAGE_CODE],
      sv: ["sv-SE", FALLBACK_LANGUAGE_CODE],
      tr: ["tr-TR", FALLBACK_LANGUAGE_CODE],
      uk: ["uk-UA", FALLBACK_LANGUAGE_CODE],
      vi: ["vi-VN", FALLBACK_LANGUAGE_CODE],
    },
    fallbackNS: ["common", "ui", "dialog"],
    debug: import.meta.env.MODE === "development",
    ns: [
      "channels",
      "connections",
      "commandPalette",
      "common",
      "config",
      "moduleConfig",
      "dialog",
      "messages",
      "nodes",
      "onboarding",
      "ui",
      "map",
    ],
  });
