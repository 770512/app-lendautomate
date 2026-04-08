import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import * as SecureStore from 'expo-secure-store';

export interface User {
  id: number;
  email: string;
  name: string;
  role: 'loan_officer' | 'collections_agent' | 'underwriter' | 'admin';
  tenantId: number;
  avatarUrl?: string;
}

interface AuthStore {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;

  // Actions
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  setIsLoading: (loading: boolean) => void;
  logout: () => void;
  login: (user: User, token: string) => void;
  hydrate: () => Promise<void>;
}

// Custom storage for Zustand that uses Expo SecureStore
const secureStorage = createJSONStorage(() => ({
  getItem: async (name: string) => {
    try {
      const item = await SecureStore.getItemAsync(name);
      return item ? JSON.parse(item) : null;
    } catch (error) {
      console.error('Error reading from secure storage:', error);
      return null;
    }
  },
  setItem: async (name: string, value: unknown) => {
    try {
      await SecureStore.setItemAsync(name, JSON.stringify(value));
    } catch (error) {
      console.error('Error writing to secure storage:', error);
    }
  },
  removeItem: async (name: string) => {
    try {
      await SecureStore.deleteItemAsync(name);
    } catch (error) {
      console.error('Error removing from secure storage:', error);
    }
  },
}));

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: true,
      isAuthenticated: false,

      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setToken: (token) => set({ token }),
      setIsLoading: (isLoading) => set({ isLoading }),

      logout: () => {
        set({ user: null, token: null, isAuthenticated: false });
      },

      login: (user, token) => {
        set({ user, token, isAuthenticated: true });
      },

      hydrate: async () => {
        // This will be called on app startup to restore auth state
        set({ isLoading: false });
      },
    }),
    {
      name: 'auth-storage',
      storage: secureStorage,
      partialize: (state) => ({
        user: state.user,
        token: state.token,
      }),
    }
  )
);
