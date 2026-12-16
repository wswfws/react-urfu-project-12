import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import ru from './locales/ru.json';

export async function createI18n() {
  const i18n = createInstance();
  await i18n.use(initReactI18next).init({
    lng: 'ru',
    fallbackLng: 'ru',
    resources: { ru: { translation: ru } },
    interpolation: { escapeValue: false },
  });
  return i18n;
}

export function requestErrorText(t, error) {
  return error.status
    ? t('common.serverError', { status: error.status })
    : t('notifications.offline');
}
