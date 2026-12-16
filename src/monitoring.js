import { init } from '@sentry/react';

export function initMonitoring() {
  const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
  if (!import.meta.env.PROD || !dsn) return;

  init({
    dsn,
    environment: import.meta.env.MODE,
    sendDefaultPii: false,
    integrations: (defaults) => defaults.filter(({ name }) => name !== 'Breadcrumbs'),
  });
}
