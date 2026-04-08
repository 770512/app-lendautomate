import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpBatchLink } from '@trpc/client';
import superjson from 'superjson';

import { RootNavigator } from './navigation/RootNavigator';
import { AuthContext } from './contexts/AuthContext';
import { useAuthStore } from './store/authStore';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

// Create a client for React Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes (formerly cacheTime)
    },
  },
});

export default function App() {
  const [appIsReady, setAppIsReady] = useState(false);
  const { user, isLoading } = useAuthStore();

  useEffect(() => {
    async function prepare() {
      try {
        // Pre-load any resources or data needed for the app
        // This is where you would load fonts, initialize databases, etc.

        // Simulate a small delay to show splash screen
        await new Promise((resolve) => setTimeout(resolve, 1000));
      } catch (e) {
        console.warn(e);
      } finally {
        setAppIsReady(true);
      }
    }

    prepare();
  }, []);

  useEffect(() => {
    if (appIsReady && !isLoading) {
      SplashScreen.hideAsync();
    }
  }, [appIsReady, isLoading]);

  if (!appIsReady || isLoading) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthContext>
          <NavigationContainer>
            <RootNavigator />
          </NavigationContainer>
        </AuthContext>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
