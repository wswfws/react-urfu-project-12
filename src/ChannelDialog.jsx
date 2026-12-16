import { Button, Group, Modal, Stack, Text, TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createChannel, removeChannel, renameChannel } from './chatData.js';

const titles = { create: 'Создать канал', rename: 'Переименовать канал', remove: 'Удалить канал' };
const actions = { create: 'Создать', rename: 'Сохранить', remove: 'Удалить' };

export default function ChannelDialog({ kind, channel, channels, token, onClose, onCreated }) {
  const queryClient = useQueryClient();
  const removing = kind === 'remove';
  const canSubmit = kind === 'create' || channel?.removable;
  const form = useForm({
    initialValues: { name: channel?.name ?? '' },
    validate: {
      name: (value) => {
        const name = value.trim();
        if (name.length < 3 || name.length > 20) return 'Введите от 3 до 20 символов';
        if (channels.some((item) => item.id !== channel?.id && item.name === name)) {
          return 'Канал с таким именем уже существует';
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
      title={titles[kind]}
      centered
      radius="lg"
    >
      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          {!canSubmit ? <Text>Канал больше недоступен.</Text> : removing ? (
            <Text style={{ overflowWrap: 'anywhere' }}>Удалить канал «{channel.name}» и все его сообщения?</Text>
          ) : (
            <TextInput label="Название" data-autofocus disabled={mutation.isPending} {...form.getInputProps('name')} />
          )}
          {mutation.error && (
            <Text c="red" size="sm" role="alert">
              {mutation.error.status ? mutation.error.message : 'Проверьте подключение и попробуйте ещё раз'}
            </Text>
          )}
          <Group justify="flex-end" mt="xs">
            <Button type="button" variant="default" onClick={onClose} disabled={mutation.isPending} data-autofocus={!canSubmit ? true : undefined}>
              Отмена
            </Button>
            {canSubmit && (
              <Button type="submit" color={removing ? 'red' : undefined} loading={mutation.isPending} data-autofocus={removing ? true : undefined}>
                {actions[kind]}
              </Button>
            )}
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
