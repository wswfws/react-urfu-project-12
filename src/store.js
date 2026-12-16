import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

export const AppStoresContext = createContext(null);

export function useChatStore(selector) {
  return useStore(useContext(AppStoresContext).chat, selector);
}

export function useNotificationStore() {
  return useContext(AppStoresContext).notifications;
}

function readSession() {
  try {
    return JSON.parse(localStorage.getItem('hexlet-chat.session') ?? 'null') ?? {};
  } catch {
    return {};
  }
}

const initialChatUi = { activeChannelId: null, channelDialog: null, isProfileOpen: false };

export const createChatStore = () => createStore((set) => ({
  ...readSession(),
  ...initialChatUi,
  setActiveChannel: (activeChannelId) => set({ activeChannelId }),
  setChannelDialog: (channelDialog) => set({ channelDialog }),
  setProfileOpen: (isProfileOpen) => set({ isProfileOpen }),
  setSession: ({ token, username }) => {
    localStorage.setItem('hexlet-chat.session', JSON.stringify({ token, username }));
    set({ token, username, ...initialChatUi });
  },
  clearSession: () => {
    localStorage.removeItem('hexlet-chat.session');
    set({ token: null, username: null, ...initialChatUi });
  },
}));
