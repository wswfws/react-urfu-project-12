import { useEffect, useMemo, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { useTranslation } from 'react-i18next';
import { requestErrorText } from './i18n.js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from '@mantine/form';
import {
  ActionIcon,
  Avatar,
  Badge,
  Button,
  Group,
  Loader,
  Menu,
  Modal,
  ScrollArea,
  Stack,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from '@mantine/core';
import {
  IconBell,
  IconBold,
  IconChevronDown,
  IconCirclePlus,
  IconCode,
  IconDots,
  IconFileText,
  IconHash,
  IconHelpCircle,
  IconInfoCircle,
  IconItalic,
  IconMenu2,
  IconMoodSmile,
  IconPaperclip,
  IconPencil,
  IconPlus,
  IconSearch,
  IconSend,
  IconSettings,
  IconStrikethrough,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import ChannelDialog from './ChannelDialog.jsx';
import { getChannels, getMessages, sendMessage } from './chatData.js';
import { useChatStore } from './store.js';

const avatarColors = ['coral', 'blue', 'mint', 'lilac', 'amber'];
const getInitials = (username) => username?.slice(0, 2).toLocaleUpperCase('ru') ?? '??';
const getTime = (message) => message.createdAt ?? message.created_at ?? message.time ?? new Date().toISOString();

function UserAvatar({ person, size = 38 }) {
  return <Avatar className={`avatar avatar-${person.color}`} size={size} radius="md">{person.initials}</Avatar>;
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
    <main className="app-shell">
      <aside className="workspace-rail" aria-label={t('workspace.list')}>
        <Tooltip label={t('workspace.hexlet')} position="right"><button className="workspace-mark" aria-label={t('workspace.name')}>{t('common.brandMark')}</button></Tooltip>
        <div className="rail-divider" />
        <Tooltip label={t('workspace.add')} position="right"><button className="rail-add" aria-label={t('workspace.add')}><IconPlus size={19} /></button></Tooltip>
        <div className="rail-bottom"><Tooltip label={t('common.help')} position="right"><button className="rail-icon" aria-label={t('common.help')}><IconHelpCircle size={20} /></button></Tooltip></div>
      </aside>

      {isMobileNavOpen && <button className="mobile-nav-scrim" onClick={() => setMobileNavOpen(false)} aria-label={t('workspace.closeNavigation')} />}
      <aside className={`sidebar ${isMobileNavOpen ? 'sidebar-open' : ''}`}>
        <button className="workspace-title"><span className="workspace-title-text">{t('workspace.team')}</span><IconChevronDown size={16} /></button>
        <div className="sidebar-scroll">
          <button className="sidebar-row"><IconPencil size={17} /><span>{t('workspace.drafts')}</span></button>
          <button className="sidebar-row"><IconBell size={17} /><span>{t('workspace.activity')}</span></button>
          <button className="sidebar-row"><IconFileText size={17} /><span>{t('workspace.later')}</span></button>

          <div className="sidebar-section">
            <div className="section-heading"><span>{t('channels.list')}</span><button onClick={() => setChannelDialog({ kind: 'create' })} title={t('channels.createTitle')}><Text component="span" size="lg" lh={1}>{t('channels.addSymbol')}</Text></button></div>
            {channelsQuery.isLoading ? <Loader size="xs" color="gray" /> : channels.map((channel) => (
              <Group key={channel.id} gap={2} wrap="nowrap">
                <button type="button" className={`channel-link ${activeChannel?.id === channel.id ? 'channel-link-active' : ''}`} style={{ minWidth: 0, flex: 1 }} aria-current={activeChannel?.id === channel.id ? 'true' : undefined} onClick={() => selectChannel(channel.id)}>
                  <span className="channel-name" title={channel.name}># {channel.name}</span>
                </button>
                {channel.removable && (
                  <Menu position="bottom-end" shadow="md">
                    <Menu.Target>
                      <ActionIcon variant="subtle" color="gray.2" aria-label={t('channels.manage')} title={channel.name} style={{ flexShrink: 0 }}>
                        <IconDots size={17} />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Item onClick={() => setChannelDialog({ kind: 'rename', id: channel.id })}>{t('channels.rename')}</Menu.Item>
                      <Menu.Item color="red" onClick={() => setChannelDialog({ kind: 'remove', id: channel.id })}>{t('channels.remove')}</Menu.Item>
                    </Menu.Dropdown>
                  </Menu>
                )}
              </Group>
            ))}
            {channelLoadError && <Text className="sidebar-error" size="xs">{channelLoadError}</Text>}
            <button className="sidebar-row add-channel" onClick={() => setChannelDialog({ kind: 'create' })}><IconCirclePlus size={17} /><span>{t('channels.add')}</span></button>
          </div>

          <div className="sidebar-section people-section">
            <div className="section-heading"><span>{t('workspace.directMessages')}</span><button aria-label={t('messages.new')}><IconPlus size={16} /></button></div>
            {people.slice(0, 5).map((person) => (
              <button key={person.name} className="person-link" onClick={() => setProfileOpen(true)}>
                <span className={`presence presence-${person.color}`}><UserAvatar person={person} size={22} /></span>
                <span>{person.name}</span>
                {person.name === username && <span className="you-label">{t('workspace.you')}</span>}
              </button>
            ))}
            <button className="sidebar-row add-channel"><IconPlus size={17} /><span>{t('workspace.addColleagues')}</span></button>
          </div>
        </div>
        <button className="profile-bar" onClick={() => setProfileOpen(true)}>
          <span className="profile-avatar-wrap"><UserAvatar person={currentUser} size={36} /><span className="online-dot" /></span>
          <span className="profile-copy"><strong>{username}</strong><small>{socketConnected ? t('profile.online') : t('profile.reconnecting')}</small></span>
          <IconDots size={19} />
        </button>
      </aside>

      <section className="chat-panel">
        <header className="chat-header">
          <button className="mobile-nav-button" onClick={() => setMobileNavOpen(true)} aria-label={t('channels.open')}><IconMenu2 size={20} /></button>
          <div className="channel-heading">
            {activeChannel ? <><div className="channel-heading-title"><IconHash size={20} /><h1 style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={activeChannel.name}>{activeChannel.name}</h1><IconChevronDown size={15} className="heading-chevron" /></div><p>{t('channels.teamChannel')}</p></> : <h1>{channelsQuery.isLoading ? t('channels.loading') : t('channels.empty')}</h1>}
          </div>
          <div className="header-actions">
            <button className="member-button" aria-label={t('channels.members')}><IconUsers size={18} /><span>{people.length}</span></button>
            <span className="header-divider" />
            <label className="search-box"><IconSearch size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('channels.search')} aria-label={t('channels.search')} />{search && <button type="button" onClick={() => setSearch('')} aria-label={t('channels.clearSearch')}><IconX size={15} /></button>}</label>
            <Tooltip label={t('common.help')}><button className="header-help" aria-label={t('common.help')}><IconInfoCircle size={20} /></button></Tooltip>
          </div>
        </header>

        <ScrollArea className="messages-scroll" type="auto" offsetScrollbars>
          <div className="messages-content">
            {activeChannel && <div className="channel-welcome"><div className="welcome-hash"><IconHash size={22} /></div><h2>{t('channels.welcome', { name: activeChannel.name })}</h2><p>{t('channels.welcomeHint')}</p><button onClick={() => setProfileOpen(true)}><IconUsers size={15} /> {t('channels.showMembers')}</button></div>}
            <div className="date-divider"><span>{t('messages.list')}</span></div>
            {messagesQuery.isLoading ? <div className="loading-state"><Loader size="sm" color="violet" /><Text c="dimmed" size="sm">{t('messages.loading')}</Text></div> : messageLoadError && !messagesQuery.data ? <div className="empty-search"><strong>{t('messages.loadFailed')}</strong><span>{messageLoadError}</span></div> : visibleMessages.length ? visibleMessages.map((message, index) => {
              const person = people.find((item) => item.name === message.username) ?? currentUser;
              const previous = visibleMessages[index - 1];
              const grouped = previous?.username === message.username && new Date(getTime(message)) - new Date(getTime(previous)) < 5 * 60_000;
              return <article className={`message-row ${grouped ? 'message-grouped' : ''}`} key={message.id}>
                {grouped ? <span className="group-time">{formatTime(getTime(message))}</span> : <UserAvatar person={person} size={38} />}
                <div className="message-body">{!grouped && <div className="message-meta"><strong>{message.username}</strong><time>{formatTime(getTime(message))}</time></div>}<p>{message.body}</p></div>
                <div className="message-hover-actions"><button aria-label={t('messages.addReaction')}><IconMoodSmile size={17} /></button><button aria-label={t('messages.reply')}><IconPencil size={16} /></button><button aria-label={t('messages.more')}><IconDots size={17} /></button></div>
              </article>;
            }) : <div className="empty-search"><strong>{search ? t('messages.noResult') : t('messages.none')}</strong><span>{search ? t('messages.trySearch') : t('messages.first')}</span></div>}
          </div>
        </ScrollArea>

        <div className="composer-wrap">
          <form className="composer" onSubmit={submitMessage}>
            <div className="composer-toolbar"><Tooltip label={t('messages.bold')}><button type="button" aria-label={t('messages.bold')}><IconBold size={17} /></button></Tooltip><Tooltip label={t('messages.italic')}><button type="button" aria-label={t('messages.italic')}><IconItalic size={17} /></button></Tooltip><Tooltip label={t('messages.strikethrough')}><button type="button" aria-label={t('messages.strikethrough')}><IconStrikethrough size={17} /></button></Tooltip><span className="toolbar-separator" /><Tooltip label={t('messages.code')}><button type="button" aria-label={t('messages.code')}><IconCode size={17} /></button></Tooltip><span className="toolbar-separator" /><Tooltip label={t('messages.link')}><button type="button" aria-label={t('messages.insertLink')}><IconPaperclip size={17} /></button></Tooltip></div>
            <Textarea className="message-input" variant="unstyled" placeholder={t('messages.placeholder', { name: activeChannel?.name ?? t('messages.noChannel') })} autosize minRows={1} maxRows={5} aria-label={t('messages.text')} disabled={!activeChannel || sendMutation.isPending} {...messageForm.getInputProps('text')} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submitMessage(); } }} />
            <div className="composer-footer"><div className="composer-tools"><Tooltip label={t('messages.attach')}><button type="button" aria-label={t('messages.attach')}><IconPlus size={19} /></button></Tooltip><Tooltip label={t('messages.emoji')}><button type="button" aria-label={t('messages.addEmoji')}><IconMoodSmile size={19} /></button></Tooltip><button type="button" className="composer-tool-text">{t('messages.format')}</button><span className="toolbar-separator" /><button type="button" aria-label={t('messages.mention')}><IconUsers size={18} /></button></div><div className="send-actions"><span role="status">{sendMutation.isPending ? t('messages.sending') : t('messages.submitHint')}</span><Menu position="top-end" shadow="md" width={170}><Menu.Target><button type="button" className="send-dropdown" aria-label={t('messages.sendSettings')}><IconChevronDown size={13} /></button></Menu.Target><Menu.Dropdown><Menu.Item>{t('messages.sendEnter')}</Menu.Item><Menu.Item>{t('messages.sendCtrlEnter')}</Menu.Item></Menu.Dropdown></Menu><button type="submit" className="send-button" disabled={sendMutation.isPending || !activeChannel || !messageForm.values.text.trim()} aria-label={t('messages.send')}><IconSend size={15} aria-hidden="true" />{t('messages.send')}</button></div></div>
            {sendMutation.error && <Text c="red" size="xs" mt={4} role="alert">{t('messages.sendFailed', { reason: requestErrorText(t, sendMutation.error) })}</Text>}
          </form>
        </div>
      </section>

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
        <Stack align="center" gap="sm" py="sm"><div className="profile-modal-avatar"><UserAvatar person={currentUser} size={72} /><span className="online-dot" /></div><Text fw={700} size="lg">{username}</Text><Badge color={socketConnected ? 'green' : 'gray'} variant="light" radius="xl">{socketConnected ? t('profile.online') : t('profile.offline')}</Badge><Button variant="light" fullWidth leftSection={<IconSettings size={17} />} onClick={logout}>{t('profile.logout')}</Button></Stack>
      </Modal>
    </main>
  );
}

export default App;
