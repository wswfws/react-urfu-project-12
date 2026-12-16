import { generatePath } from 'react-router';
import { filterProfanity } from './profanity.js';

const routes = {
  signup: () => '/api/v1/signup',
  login: () => '/api/v1/login',
  channels: () => '/api/v1/channels',
  channel: (id) => generatePath('/api/v1/channels/:id', { id: encodeURIComponent(id) }),
  messages: () => '/api/v1/messages',
};

async function request(path, { token, method = 'GET', body } = {}) {
  const response = await fetch(path, {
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

export const signUp = (username, password) => request(routes.signup(), {
  method: 'POST',
  body: { username, password },
});

export const logIn = (username, password) => request(routes.login(), {
  method: 'POST',
  body: { username, password },
});

export const getChannels = async (token) => {
  const channels = await request(routes.channels(), { token });
  return channels.map((channel) => ({ ...channel, name: filterProfanity(channel.name) }));
};

export const getMessages = async (token) => {
  const messages = await request(routes.messages(), { token });
  return messages.map((message) => ({ ...message, body: filterProfanity(message.body) }));
};

export const createChannel = (token, name) => request(routes.channels(), {
  token,
  method: 'POST',
  body: { name: filterProfanity(name) },
});

export const renameChannel = (token, id, name) => request(routes.channel(id), {
  token,
  method: 'PATCH',
  body: { name: filterProfanity(name) },
});
export const removeChannel = (token, id) => request(routes.channel(id), {
  token,
  method: 'DELETE',
});

export const sendMessage = (token, { channelId, username, body }) => request(routes.messages(), {
  token,
  method: 'POST',
  body: { channelId, username, body: filterProfanity(body) },
});
