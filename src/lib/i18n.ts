import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import lo from "../locales/lo.json";
import en from "../locales/en.json";
import { readPreference, writePreference } from "./preferences";
const preferred = readPreference("lang", "lo");
void i18n.use(initReactI18next).init({
  resources: { lo: { translation: lo }, en: { translation: en } },
  lng: preferred === "en" ? "en" : "lo",
  fallbackLng: "lo",
  keySeparator: false,
  interpolation: { escapeValue: false },
});
i18n.on("languageChanged", (lang) => {
  document.documentElement.lang = lang;
  writePreference("lang", lang);
});
document.documentElement.lang = i18n.language;
export default i18n;
