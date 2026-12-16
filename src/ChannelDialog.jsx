import { Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { requestErrorText } from './i18n.js';
import { filterProfanity } from './profanity.js';
import { useNotificationStore } from './store.js';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createChannel, removeChannel, renameChannel } from './chatData.js';

export default function ChannelDialog({ kind, channel, channels, token, onClose, onCreated }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const notificationStore = useNotificationStore();
  const removing = kind === 'remove';
  const canSubmit = kind === 'create' || channel?.removable;
  const form = useForm({
    initialValues: { name: channel?.name ?? '' },
    validate: {
      name: (value) => {
        const name = filterProfanity(value.trim());
        if (name.length < 3 || name.length > 20) return t('common.nameLength');
        if (channels.some((item) => item.id !== channel?.id && item.name === name)) {
          return t('channels.duplicate');
        }
        return null;
      },
    },
  });
  const mutation = useMutation({
    networkMode: 'always',
    retry: false,
    mutationFn: ({ name }) => {
      if (removing) return removeChannel(token, channel.id);
      if (kind === 'rename') return renameChannel(token, channel.id, name.trim());
      return createChannel(token, name.trim());
    },
    onSuccess: (result) => {
      queryClient.setQueryData(['channels'], (current = []) => {
        if (removing) return current.filter((item) => item.id !== channel.id);
        return current.some((item) => item.id === result.id)
          ? current.map((item) => item.id === result.id ? result : item)
          : [...current, result];
      });
      queryClient.invalidateQueries({ queryKey: ['channels'] });
      if (removing) queryClient.invalidateQueries({ queryKey: ['messages'] });
      if (kind === 'create') onCreated(result.id);
      notifications.show({
        message: t(`notifications.channel.${kind}`),
        color: 'green',
        role: 'status',
        closeButtonProps: { 'aria-label': t('common.close') },
      }, notificationStore);
      onClose();
    },
  });
  const submit = (values) => {
    if (canSubmit && !mutation.isPending) mutation.mutate(values);
  };
  const handleSubmit = removing
    ? (event) => { event.preventDefault(); submit({}); }
    : form.onSubmit(submit);

  return (
    <Modal
      opened
      onClose={() => { if (!mutation.isPending) onClose(); }}
      closeOnEscape={!mutation.isPending}
      closeOnClickOutside={!mutation.isPending}
      withCloseButton={!mutation.isPending}
      title={t('channels.' + kind + 'Title')}
      closeButtonProps={{ 'aria-label': t('common.close') }}
      centered
      radius="lg"
    >
      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          {!canSubmit ? <Text>{t('channels.unavailable')}</Text> : removing ? (
            <Text style={{ overflowWrap: 'anywhere' }}>{t('channels.removeConfirm', { name: channel.name })}</Text>
          ) : (
            <TextInput label={t('channels.name')} data-autofocus disabled={mutation.isPending} {...form.getInputProps('name')} />
          )}
          {mutation.error && (
            <Text c="red" size="sm" role="alert">
              {requestErrorText(t, mutation.error)}
            </Text>
          )}
          <Group justify="flex-end" mt="xs">
            <Button type="button" variant="default" onClick={onClose} disabled={mutation.isPending} data-autofocus={!canSubmit ? true : undefined}>
              {t('common.cancel')}
            </Button>
            {canSubmit && (
              <Button type="submit" color={removing ? 'red' : undefined} loading={mutation.isPending} data-autofocus={removing ? true : undefined}>
                {t(removing ? 'channels.remove' : 'messages.send')}
              </Button>
            )}
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
