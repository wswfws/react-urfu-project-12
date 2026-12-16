import { Button, PasswordInput, Text, TextInput, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router';
import { logIn, signUp } from './chatData.js';
import { useChatStore } from './store.js';

export default function AuthPage({ isSignUp = false }) {
  const token = useChatStore((state) => state.token);
  const setSession = useChatStore((state) => state.setSession);
  const queryClient = useQueryClient();
  const form = useForm({
    initialValues: { username: '', password: '', confirmation: '' },
    validate: {
      username: (value) => {
        const name = value.trim();
        if (!name) return 'Введите имя пользователя';
        if (isSignUp && (name.length < 3 || name.length > 20)) return 'Введите от 3 до 20 символов';
        return null;
      },
      password: (value) => {
        if (!value) return 'Введите пароль';
        if (isSignUp && value.length < 6) return 'Пароль должен содержать не менее 6 символов';
        return null;
      },
      confirmation: (value, values) => {
        if (!isSignUp) return null;
        if (!value) return 'Подтвердите пароль';
        return value === values.password ? null : 'Пароли должны совпадать';
      },
    },
  });
  const mutation = useMutation({
    networkMode: 'always',
    mutationFn: ({ username, password }) => (isSignUp ? signUp : logIn)(username.trim(), password),
    onSuccess: (session) => {
      queryClient.clear();
      setSession(session);
    },
    onError: (error) => {
      if (isSignUp && error.status === 409) {
        form.setFieldError('username', 'Такой пользователь уже существует');
      }
    },
  });

  if (token) return <Navigate to="/" replace />;

  const error = mutation.error;
  let formError;
  if (error && !(isSignUp && error.status === 409)) {
    formError = !isSignUp && error.status === 401
      ? 'Неверное имя пользователя или пароль'
      : error.status ? error.message : 'Проверьте подключение и попробуйте ещё раз';
  }
  const submit = form.onSubmit((values) => {
    if (!mutation.isPending) mutation.mutate(values);
  });

  return (
    <main className="auth-screen">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-logo" aria-hidden="true">h</div>
        <Title order={1} size="h3" ta="center">{isSignUp ? 'Регистрация' : 'Вход'}</Title>
        <TextInput label="Имя пользователя" autoComplete="username" autoFocus withAsterisk disabled={mutation.isPending} {...form.getInputProps('username')} />
        <PasswordInput label="Пароль" autoComplete={isSignUp ? 'new-password' : 'current-password'} withAsterisk disabled={mutation.isPending} {...form.getInputProps('password')} />
        {isSignUp && (
          <PasswordInput label="Подтвердите пароль" autoComplete="new-password" withAsterisk disabled={mutation.isPending} {...form.getInputProps('confirmation')} />
        )}
        {formError && <Text c="red" size="sm" role="alert">{formError}</Text>}
        <Button type="submit" fullWidth loading={mutation.isPending}>{isSignUp ? 'Зарегистрироваться' : 'Войти'}</Button>
        <Button component={Link} to={isSignUp ? '/login' : '/signup'} variant="subtle">
          {isSignUp ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт'}
        </Button>
      </form>
    </main>
  );
}
