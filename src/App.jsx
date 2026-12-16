import { useEffect, useMemo, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { useTranslation } from 'react-i18next';
import { requestErrorText } from './i18n.js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from '@mantine/form';
import {
  ActionIcon,
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Center,
  Divider,
  Flex,
  Group,
  Loader,
  Menu,
  Modal,
  Paper,
  ScrollArea,
  Stack,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
  Title,
  UnstyledButton,
} from '@mantine/core';
import { IconDots, IconHash, IconMenu2, IconSearch, IconSend, IconSettings, IconX } from '@tabler/icons-react';
import ChannelDialog from './ChannelDialog.jsx';
import { getChannels, getMessages, sendMessage } from './chatData.js';
import { useChatStore } from './store.js';

const avatarColors = ['orange', 'blue', 'teal', 'violet', 'yellow'];
const getInitials = (username) => username?.slice(0, 2).toLocaleUpperCase('ru') ?? '??';
const getTime = (message) => message.createdAt ?? message.created_at ?? message.time ?? new Date().toISOString();

function UserAvatar({ person, size = 38 }) {
  return <Avatar color={person.color} style={{ flexShrink: 0 }} size={size} radius="md">{person.initials}</Avatar>;
}

function App({ socket }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage;
  const timeFormat = useMemo(() => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }), [locale]);
  const formatTime = (value) => timeFormat.format(new Date(value));
  const logout = useOutletContext();
  const queryClient = useQueryClient();
  const token = useChatStore((state) => state.token);
  const username = useChatStore((state) => state.username);
  const activeChannelId = useChatStore((state) => state.activeChannelId);
  const setActiveChannel = useChatStore((state) => state.setActiveChannel);
  const clearSession = useChatStore((state) => state.clearSession);
  const [search, setSearch] = useState('');
  const channelDialog = useChatStore((state) => state.channelDialog);
  const setChannelDialog = useChatStore((state) => state.setChannelDialog);
  const isProfileOpen = useChatStore((state) => state.isProfileOpen);
  const setProfileOpen = useChatStore((state) => state.setProfileOpen);
  const [isMobileNavOpen, setMobileNavOpen] = useState(false);
  const [socketConnected, setSocketConnected] = useState(Boolean(socket?.connected));

  const messageForm = useForm({ initialValues: { text: '' }, validate: { text: (value) => (value.trim() ? null : t('messages.required')) } });

  const channelsQuery = useQuery({
    queryKey: ['channels'],
    queryFn: () => getChannels(token),
    enabled: Boolean(token),
    meta: { errorTitleKey: 'notifications.channelsLoadFailed' },
  });
  const messagesQuery = useQuery({
    queryKey: ['messages'],
    queryFn: () => getMessages(token),
    enabled: Boolean(token),
    meta: { errorTitleKey: 'messages.loadFailed' },
  });
  const channels = channelsQuery.data ?? [];
  const messages = messagesQuery.data ?? [];
  const defaultChannel = channels.find((channel) => channel.name === 'general') ?? channels[0];
  const activeChannel = channels.find((channel) => channel.id === activeChannelId) ?? defaultChannel;
  const currentUser = { name: username ?? '', initials: getInitials(username), color: 'blue' };
  const people = useMemo(() => {
    const names = [...new Set([username, ...messages.map((message) => message.username)].filter(Boolean))];
    return names.map((name, index) => ({ name, initials: getInitials(name), color: avatarColors[index % avatarColors.length] }));
  }, [messages, username]);
  const channelMessages = messages.filter((message) => message.channelId === activeChannel?.id);

  useEffect(() => {
    if (channels.length > 0 && !channels.some((channel) => channel.id === activeChannelId)) {
      setActiveChannel(defaultChannel.id);
      setSearch('');
    }
  }, [activeChannelId, channels, defaultChannel, setActiveChannel]);

  useEffect(() => {
    if (!socket) return undefined;
    const refreshChannels = () => queryClient.invalidateQueries({ queryKey: ['channels'] });
    const refreshMessages = () => queryClient.invalidateQueries({ queryKey: ['messages'] });
    const updateSocketStatus = () => setSocketConnected(Boolean(socket.connected));
    const handleConnect = () => {
      updateSocketStatus();
      refreshChannels();
      refreshMessages();
    };
    const refreshAfterRemoval = () => {
      refreshChannels();
      refreshMessages();
    };
    const channelEvents = ['newChannel', 'renameChannel'];
    const messageEvents = ['newMessage', 'renameMessage', 'removeMessage'];

    channelEvents.forEach((eventName) => socket.on(eventName, refreshChannels));
    messageEvents.forEach((eventName) => socket.on(eventName, refreshMessages));
    socket.on('removeChannel', refreshAfterRemoval);
    socket.on('connect', handleConnect);
    socket.on('disconnect', updateSocketStatus);
    socket.on('connect_error', updateSocketStatus);
    updateSocketStatus();

    return () => {
      channelEvents.forEach((eventName) => socket.off(eventName, refreshChannels));
      messageEvents.forEach((eventName) => socket.off(eventName, refreshMessages));
      socket.off('removeChannel', refreshAfterRemoval);
      socket.off('connect', handleConnect);
      socket.off('disconnect', updateSocketStatus);
      socket.off('connect_error', updateSocketStatus);
    };
  }, [queryClient, socket]);

  useEffect(() => {
    const error = channelsQuery.error ?? messagesQuery.error;
    if (error?.status === 401) {
      queryClient.clear();
      clearSession();
    }
  }, [channelsQuery.error, messagesQuery.error, clearSession, queryClient]);

  const sendMutation = useMutation({
    networkMode: 'always',
    retry: false,
    mutationFn: (text) => sendMessage(token, { channelId: activeChannel.id, username, body: text.trim() }),
    onSuccess: () => {
      messageForm.reset();
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });

  const visibleMessages = useMemo(() => {
    const term = search.trim().toLocaleLowerCase(locale);
    const filtered = channelMessages.filter((message) => !term || `${message.username} ${message.body}`.toLocaleLowerCase(locale).includes(term));
    return [...filtered].sort((left, right) => new Date(getTime(left)) - new Date(getTime(right)));
  }, [channelMessages, search, locale]);

  if (!token) return <Navigate to="/login" replace />;

  const selectChannel = (id) => {
    setActiveChannel(id);
    setSearch('');
    setMobileNavOpen(false);
  };
  const submitMessage = messageForm.onSubmit(({ text }) => {
    if (activeChannel && !sendMutation.isPending) sendMutation.mutate(text);
  });
  const messageLoadError = messagesQuery.error && requestErrorText(t, messagesQuery.error);
  const channelLoadError = channelsQuery.error && requestErrorText(t, channelsQuery.error);

  return (
    <Flex component="main" pos="relative" flex={1} mih={0} bg="white" style={{ overflow: 'hidden' }}>

      {isMobileNavOpen && (
        <UnstyledButton
          hiddenFrom="sm"
          pos="absolute"
          style={{ inset: 0, zIndex: 2 }}
          bg="rgba(22, 15, 24, 0.55)"
          onClick={() => setMobileNavOpen(false)}
          aria-label={t('workspace.closeNavigation')}
        />
      )}
      <Stack
        component="aside"
        aria-label={t('channels.list')}
        gap={0}
        w={{ base: 240, sm: 220, md: 255 }}
        h="100%"
        pos={{ base: 'absolute', sm: 'relative' }}
        display={{ base: isMobileNavOpen ? 'flex' : 'none', sm: 'flex' }}
        bg="workspace.8"
        c="white"
        style={{ zIndex: 3, flexShrink: 0 }}
      >
        <Group h={62} px="md" justify="space-between" wrap="nowrap" style={{ flexShrink: 0 }}>
          <Text fw={700} truncate>{t('workspace.team')}</Text>
          <ActionIcon
            hiddenFrom="sm"
            variant="subtle"
            color="gray.2"
            aria-label={t('workspace.closeNavigation')}
            onClick={() => setMobileNavOpen(false)}
          >
            <IconX size={18} />
          </ActionIcon>
        </Group>
        <Divider color="workspace.6" />
        <ScrollArea flex={1} mih={0} px="xs" py="md" type="auto">
          <Group justify="space-between" mb="xs" px="xs">
            <Text size="sm" fw={600} c="workspace.0">{t('channels.list')}</Text>
            <ActionIcon
              variant="subtle"
              color="gray.2"
              onClick={() => setChannelDialog({ kind: 'create' })}
              title={t('channels.createTitle')}
            >
              {t('channels.addSymbol')}
            </ActionIcon>
          </Group>
          <Stack gap={2}>
            {channelsQuery.isLoading && <Loader size="xs" color="gray.2" mx="xs" />}
            {channels.map((channel) => {
              const selected = activeChannel?.id === channel.id;
              return (
                <Group key={channel.id} gap={2} wrap="nowrap">
                  <Button
                    size="compact-sm"
                    px="xs"
                    miw={0}
                    flex={1}
                    justify="flex-start"
                    variant={selected ? 'filled' : 'subtle'}
                    color={selected ? 'blue.8' : 'gray.2'}
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => selectChannel(channel.id)}
                  >
                    <Text component="span" size="sm" truncate title={channel.name}># {channel.name}</Text>
                  </Button>
                  {channel.removable && (
                    <Menu position="bottom-end" shadow="md">
                      <Menu.Target>
                        <ActionIcon
                          variant="subtle"
                          color="gray.2"
                          aria-label={t('channels.manage')}
                          title={channel.name}
                          style={{ flexShrink: 0 }}
                        >
                          <IconDots size={17} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item onClick={() => setChannelDialog({ kind: 'rename', id: channel.id })}>
                          {t('channels.rename')}
                        </Menu.Item>
                        <Menu.Item color="red" onClick={() => setChannelDialog({ kind: 'remove', id: channel.id })}>
                          {t('channels.remove')}
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  )}
                </Group>
              );
            })}
          </Stack>
          {channelLoadError && <Text c="red.2" size="xs" p="xs">{channelLoadError}</Text>}
        </ScrollArea>
        <Divider color="workspace.6" />
        <UnstyledButton
          onClick={() => setProfileOpen(true)}
          bg="workspace.9"
          c="white"
          px="sm"
          py="xs"
          style={{ flexShrink: 0 }}
        >
          <Group gap="xs" wrap="nowrap">
            <UserAvatar person={currentUser} size={36} />
            <Stack gap={2} flex={1} miw={0}>
              <Text size="sm" fw={600} truncate>{username}</Text>
              <Text size="xs" c="workspace.0">{socketConnected ? t('profile.online') : t('profile.reconnecting')}</Text>
            </Stack>
            <IconDots size={19} />
          </Group>
        </UnstyledButton>
      </Stack>

      <Stack component="section" flex={1} miw={0} mih={0} gap={0}>
        <Group component="header" h={62} px={{ base: 'xs', sm: 'md' }} wrap="nowrap"
          gap="xs" style={{ flexShrink: 0 }}>
          <ActionIcon hiddenFrom="sm" variant="subtle" onClick={() => setMobileNavOpen(true)}
            aria-label={t('channels.open')} aria-expanded={isMobileNavOpen}>
            <IconMenu2 size={20} />
          </ActionIcon>
          <Box flex={1} miw={0}>
            <Title order={1} size="h5" lineClamp={1} title={activeChannel?.name}>
              {activeChannel?.name ?? t(channelsQuery.isLoading ? 'channels.loading' : 'channels.empty')}
            </Title>
            {activeChannel && <Text size="xs" c="dimmed" truncate>{t('channels.teamChannel')}</Text>}
          </Box>
          <TextInput
            size="xs"
            w={{ base: '8rem', sm: '13rem' }}
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            placeholder={t('channels.search')}
            aria-label={t('channels.search')}
            leftSection={<IconSearch size={15} />}
            rightSection={search && (
              <ActionIcon size="xs" variant="subtle" onClick={() => setSearch('')} aria-label={t('channels.clearSearch')}>
                <IconX size={14} />
              </ActionIcon>
            )}
          />
        </Group>
        <Divider />

        <ScrollArea flex={1} mih={0} type="auto" offsetScrollbars>
          <Stack maw={1050} mx="auto" px={{ base: 'sm', sm: 'xl' }} py="lg" gap="sm">
            {activeChannel && (
              <Stack gap="xs" py="sm">
                <ThemeIcon size="xl" variant="light"><IconHash size={22} /></ThemeIcon>
                <Title order={2} size="h3" style={{ overflowWrap: 'anywhere' }}>
                  {t('channels.welcome', { name: activeChannel.name })}
                </Title>
                <Text size="sm" c="dimmed">{t('channels.welcomeHint')}</Text>
              </Stack>
            )}
            <Divider label={t('messages.list')} labelPosition="center" />
            {messagesQuery.isLoading && (
              <Center mih={140}>
                <Stack align="center" gap="xs">
                  <Loader size="sm" />
                  <Text c="dimmed" size="sm">{t('messages.loading')}</Text>
                </Stack>
              </Center>
            )}
            {messageLoadError && !messagesQuery.data && (
              <Alert color="red" title={t('messages.loadFailed')}>{messageLoadError}</Alert>
            )}
            {!messagesQuery.isLoading && (!messageLoadError || messagesQuery.data) && (
              visibleMessages.length > 0 ? visibleMessages.map((message) => {
                const person = people.find((item) => item.name === message.username) ?? currentUser;
                const time = getTime(message);
                return (
                  <Group component="article" key={message.id} align="flex-start" wrap="nowrap" gap="sm">
                    <UserAvatar person={person} />
                    <Stack flex={1} miw={0} gap={2}>
                      <Group gap="xs" align="baseline">
                        <Text size="sm" fw={700} truncate>{message.username}</Text>
                        <Text component="time" size="xs" c="dimmed">{formatTime(time)}</Text>
                      </Group>
                      <Text size="sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message.body}</Text>
                    </Stack>
                  </Group>
                );
              }) : (
                <Stack align="center" justify="center" mih={140} gap="xs" ta="center">
                  <Text fw={600} size="sm">{search ? t('messages.noResult') : t('messages.none')}</Text>
                  <Text c="dimmed" size="sm">{search ? t('messages.trySearch') : t('messages.first')}</Text>
                </Stack>
              )
            )}
          </Stack>
        </ScrollArea>

        <Box px={{ base: 'sm', sm: 'xl' }} pb="md" pt="xs" style={{ flexShrink: 0 }}>
          <Paper component="form" maw={1050} mx="auto" withBorder radius="md" p="xs" onSubmit={submitMessage}>
            <Textarea
              variant="unstyled"
              placeholder={t('messages.placeholder', { name: activeChannel?.name ?? t('messages.noChannel') })}
              autosize
              minRows={1}
              maxRows={5}
              aria-label={t('messages.text')}
              disabled={!activeChannel || sendMutation.isPending}
              {...messageForm.getInputProps('text')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  submitMessage();
                }
              }}
            />
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Text size="xs" c="dimmed" role="status">
                {sendMutation.isPending ? t('messages.sending') : t('messages.submitHint')}
              </Text>
              <Button
                type="submit"
                size="compact-sm"
                color="teal.8"
                leftSection={<IconSend size={15} aria-hidden="true" />}
                disabled={sendMutation.isPending || !activeChannel || !messageForm.values.text.trim()}
              >
                {t('messages.send')}
              </Button>
            </Group>
            {sendMutation.error && (
              <Text c="red" size="xs" mt={4} role="alert">
                {t('messages.sendFailed', { reason: requestErrorText(t, sendMutation.error) })}
              </Text>
            )}
          </Paper>
        </Box>
      </Stack>

      {channelDialog && (
        <ChannelDialog
          key={`${channelDialog.kind}-${channelDialog.id ?? ''}`}
          kind={channelDialog.kind}
          channel={channels.find((channel) => channel.id === channelDialog.id)}
          channels={channels}
          token={token}
          onClose={() => setChannelDialog(null)}
          onCreated={selectChannel}
        />
      )}

      <Modal closeButtonProps={{ 'aria-label': t('common.close') }} opened={isProfileOpen} onClose={() => setProfileOpen(false)} title={t('profile.title')} centered radius="lg" size="sm">
        <Stack align="center" gap="sm" py="sm"><UserAvatar person={currentUser} size={72} /><Text fw={700} size="lg">{username}</Text><Badge color={socketConnected ? 'green' : 'gray'} variant="light" radius="xl">{socketConnected ? t('profile.online') : t('profile.offline')}</Badge><Button variant="light" fullWidth leftSection={<IconSettings size={17} />} onClick={logout}>{t('profile.logout')}</Button></Stack>
      </Modal>
    </Flex>
  );
}

export default App;
