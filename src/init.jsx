import { Anchor, Button, Group, MantineProvider, Stack, Text, Title, createTheme } from '@mantine/core';
import { BrowserRouter, Link, Outlet, Route, Routes, useNavigate } from 'react-router';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import '@mantine/core/styles.css';
import './styles.css';
import App from './App.jsx';
import AuthPage from './AuthPage.jsx';
import { useChatStore } from './store.js';

const theme = createTheme({
  primaryColor: 'violet',
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  defaultRadius: 'md',
  colors: {
    violet: ['#f5eff8', '#e9def0', '#d6c2e2', '#c1a4d2', '#aa82c0', '#9469ac', '#805694', '#6c467d', '#593a67', '#472e51'],
  },
});

function SiteLayout() {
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
    <div className="site-layout">
      <Group component="header" justify="space-between" px="md" py="xs" bg="white" style={{ borderBottom: '1px solid var(--line)' }}>
        <Anchor component={Link} to="/" fw={700} underline="hover">Hexlet Chat</Anchor>
        {token && <Button onClick={logout} variant="light" size="compact-sm">Выйти</Button>}
      </Group>
      <Outlet context={logout} />
    </div>
  );
}

function NotFound() {
  return (
    <Stack component="main" align="center" justify="center" style={{ overflowY: 'auto' }} p="md">
      <Title order={1}>404 — Страница не найдена</Title>
      <Text c="dimmed">Проверьте адрес или вернитесь на главную.</Text>
      <Button component={Link} to="/">На главную</Button>
    </Stack>
  );
}

const init = async (socket) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: false },
    },
  });

  return (
    <MantineProvider theme={theme}>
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
    </MantineProvider>
  );
};

export default init;
