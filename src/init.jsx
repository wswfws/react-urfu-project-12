import { useEffect } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { createI18n, requestErrorText } from './i18n.js';
import { createNotificationsStore, Notifications, notifications } from '@mantine/notifications';
import { Anchor, Button, Group, MantineProvider, Stack, Text, Title, createTheme } from '@mantine/core';
import { BrowserRouter, Link, Outlet, Route, Routes, useNavigate } from 'react-router';
import { QueryCache, QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import App from './App.jsx';
import AuthPage from './AuthPage.jsx';
import { AppStoresContext, createChatStore, useChatStore, useNotificationStore } from './store.js';

const headerHeight = 48;

const theme = createTheme({
  primaryColor: 'violet',
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  defaultRadius: 'md',
  colors: {
    workspace: ['#f8edf8', '#ecdaed', '#debcdf', '#c796c9', '#ab6bac', '#8a478b', '#6c316e', '#5a245a', '#4a154b', '#3f1140'],
    violet: ['#f5eff8', '#e9def0', '#d6c2e2', '#c1a4d2', '#aa82c0', '#9469ac', '#805694', '#6c467d', '#593a67', '#472e51'],
  },
});

function NetworkNotifications() {
  const { t } = useTranslation();
  const notificationStore = useNotificationStore();
  useEffect(() => {
    const id = 'network-offline';
    const showOffline = () => notifications.show({
      id,
      title: t('notifications.offline'),
      message: t('common.connection'),
      color: 'red',
      autoClose: false,
      withCloseButton: false,
      role: 'alert',
    }, notificationStore);
    const hideOffline = () => notifications.hide(id, notificationStore);

    window.addEventListener('offline', showOffline);
    window.addEventListener('online', hideOffline);
    if (!navigator.onLine) showOffline();

    return () => {
      window.removeEventListener('offline', showOffline);
      window.removeEventListener('online', hideOffline);
      hideOffline();
    };
  }, [t, notificationStore]);

  return null;
}

function SiteLayout() {
  const { t, i18n } = useTranslation();
  useEffect(() => {
    document.documentElement.lang = i18n.resolvedLanguage;
    document.title = t('common.brand');
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('site.description'));
  }, [i18n.resolvedLanguage, t]);
  const token = useChatStore((state) => state.token);
  const clearSession = useChatStore((state) => state.clearSession);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const logout = () => {
    clearSession();
    queryClient.clear();
    navigate('/login', { replace: true });
  };

  return (
    <Stack h="100dvh" gap={0}>
      <Group component="header" h={headerHeight} justify="space-between" px="md" bg="white" style={{ flexShrink: 0, borderBottom: '1px solid var(--mantine-color-gray-3)' }}>
        <Anchor component={Link} to="/" fw={700} underline="hover">{t('common.brand')}</Anchor>
        {token && <Button onClick={logout} variant="light" size="compact-sm">{t('common.logout')}</Button>}
      </Group>
      <Outlet context={logout} />
    </Stack>
  );
}

function NotFound() {
  const { t } = useTranslation();
  return (
    <Stack component="main" flex={1} mih={0} align="center" justify="center" style={{ overflowY: 'auto' }} p="md">
      <Title order={1}>{t('site.notFound')}</Title>
      <Text c="dimmed">{t('site.notFoundHint')}</Text>
      <Button component={Link} to="/">{t('common.home')}</Button>
    </Stack>
  );
}

const init = async (socket) => {
  const i18n = await createI18n();
  const stores = { chat: createChatStore(), notifications: createNotificationsStore() };
  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        const titleKey = query.meta?.errorTitleKey;
        if (!titleKey || error.status === 401 || !navigator.onLine) return;

        notifications.show({
          id: `load-${query.queryHash}`,
          title: i18n.t(titleKey),
          message: requestErrorText(i18n.t, error),
          color: 'red',
          role: 'alert',
          closeButtonProps: { 'aria-label': i18n.t('common.close') },
        }, stores.notifications);
      },
      onSuccess: (_data, query) => {
        if (query.meta?.errorTitleKey) notifications.hide(`load-${query.queryHash}`, stores.notifications);
      },
    }),
    defaultOptions: {
      queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: false },
    },
  });

  return (
    <AppStoresContext.Provider value={stores}>
      <MantineProvider theme={theme}>
        <I18nextProvider i18n={i18n}>
          <Notifications store={stores.notifications} position="top-right" mt={headerHeight} styles={{ root: { pointerEvents: 'none' }, notification: { pointerEvents: 'auto' } }} />
          <NetworkNotifications />
          <QueryClientProvider client={queryClient}>
            <BrowserRouter>
              <Routes>
                <Route element={<SiteLayout />}>
                  <Route index element={<App socket={socket} />} />
                  <Route path="login" element={<AuthPage key="login" />} />
                  <Route path="signup" element={<AuthPage key="signup" isSignUp />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </QueryClientProvider>
        </I18nextProvider>
      </MantineProvider>
    </AppStoresContext.Provider>
  );
};

export default init;
