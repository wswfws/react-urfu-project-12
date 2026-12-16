import { Button, Flex, Paper, PasswordInput, Stack, Text, TextInput, ThemeIcon, Title } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { requestErrorText } from './i18n.js';
import { logIn, signUp } from './chatData.js';
import { useChatStore } from './store.js';

export default function AuthPage({ isSignUp = false }) {
  const { t } = useTranslation();
  const token = useChatStore((state) => state.token);
  const setSession = useChatStore((state) => state.setSession);
  const queryClient = useQueryClient();
  const form = useForm({
    initialValues: { username: '', password: '', confirmation: '' },
    validate: {
      username: (value) => {
        const name = value.trim();
        if (!name) return t('auth.usernameRequired');
        if (isSignUp && (name.length < 3 || name.length > 20)) return t('common.nameLength');
        return null;
      },
      password: (value) => {
        if (!value) return t('auth.passwordRequired');
        if (isSignUp && value.length < 6) return t('auth.passwordLength');
        return null;
      },
      confirmation: (value, values) => {
        if (!isSignUp) return null;
        if (!value) return t('auth.confirmation');
        return value === values.password ? null : t('auth.passwordMismatch');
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
        form.setFieldError('username', t('auth.usernameTaken'));
      }
    },
  });

  if (token) return <Navigate to="/" replace />;

  const error = mutation.error;
  let formError;
  if (error && !(isSignUp && error.status === 409)) {
    formError = !isSignUp && error.status === 401
      ? t('auth.invalidCredentials')
      : requestErrorText(t, error);
  }
  const submit = form.onSubmit((values) => {
    if (!mutation.isPending) mutation.mutate(values);
  });

  return (
    <Flex component="main" direction="column" align="center" flex={1} mih={0} p="md" bg="gray.0" style={{ overflowY: 'auto' }}>
      <Paper component="form" onSubmit={submit} shadow="sm" withBorder radius="lg" p={{ base: 'lg', sm: 'xl' }} w="100%" maw={390} my="auto">
        <Stack gap="md">
          <ThemeIcon size={46} radius="lg" mx="auto" aria-hidden="true">{t('common.brandMark')}</ThemeIcon>
          <Title order={1} size="h3" ta="center">{isSignUp ? t('auth.signupTitle') : t('auth.loginTitle')}</Title>
          <TextInput label={t(isSignUp ? 'auth.username' : 'auth.nickname')} autoComplete="username" autoFocus aria-required="true" disabled={mutation.isPending} {...form.getInputProps('username')} />
          <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.togglePassword') }} label={t('auth.password')} autoComplete={isSignUp ? 'new-password' : 'current-password'} aria-required="true" disabled={mutation.isPending} {...form.getInputProps('password')} />
          {isSignUp && (
            <PasswordInput visibilityToggleButtonProps={{ 'aria-label': t('common.togglePassword') }} label={t('auth.confirmation')} autoComplete="new-password" aria-required="true" disabled={mutation.isPending} {...form.getInputProps('confirmation')} />
          )}
          {formError && <Text c="red" size="sm" role="alert">{formError}</Text>}
          <Button type="submit" fullWidth loading={mutation.isPending}>{isSignUp ? t('auth.signup') : t('auth.login')}</Button>
          <Button component={Link} to={isSignUp ? '/login' : '/signup'} variant="subtle">
            {isSignUp ? t('auth.loginLink') : t('auth.signupTitle')}
          </Button>
        </Stack>
      </Paper>
    </Flex>
  );
}
