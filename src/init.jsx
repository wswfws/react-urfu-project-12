import { Button, MantineProvider, Stack, Text, Title, createTheme } from '@mantine/core';
import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@mantine/core/styles.css';
import './styles.css';
import App from './App.jsx';

const theme = createTheme({
  primaryColor: 'violet',
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  defaultRadius: 'md',
  colors: {
    violet: ['#f5eff8', '#e9def0', '#d6c2e2', '#c1a4d2', '#aa82c0', '#9469ac', '#805694', '#6c467d', '#593a67', '#472e51'],
  },
});

function NotFound() {
  return (
    <Stack component="main" align="center" justify="center" mih="100dvh" p="md">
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
            <Route element={<App socket={socket} />}>
              <Route index element={null} />
              <Route path="login" element={null} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </MantineProvider>
  );
};

export default init;
