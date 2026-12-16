import { filterProfanity } from './profanity.js';

async function request(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(`/api/v1${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error('HTTP ' + response.status);
    error.status = response.status;
    throw error;
  }
  return data;
}

export const signUp = (username, password) => request('/signup', {
  method: 'POST',
  body: { username, password },
});

export const logIn = (username, password) => request('/login', {
  method: 'POST',
  body: { username, password },
});

export const getChannels = async (token) => {
  const channels = await request('/channels', { token });
  return channels.map((channel) => ({ ...channel, name: filterProfanity(channel.name) }));
};

export const getMessages = async (token) => {
  const messages = await request('/messages', { token });
  return messages.map((message) => ({ ...message, body: filterProfanity(message.body) }));
};

export const createChannel = (token, name) => request('/channels', {
  token,
  method: 'POST',
  body: { name: filterProfanity(name) },
});

export const renameChannel = (token, id, name) => request(`/channels/${encodeURIComponent(id)}`, {
  token,
  method: 'PATCH',
  body: { name: filterProfanity(name) },
});
export const removeChannel = (token, id) => request(`/channels/${encodeURIComponent(id)}`, {
  token,
  method: 'DELETE',
});

export const sendMessage = (token, { channelId, username, body }) => request('/messages', {
  token,
  method: 'POST',
  body: { channelId, username, body: filterProfanity(body) },
});
