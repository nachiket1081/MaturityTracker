import { useEffect, useState, useCallback } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Sentry from '@sentry/react-native';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { NotificationBanner } from '@/components/NotificationBanner';
import { pollDueNotifications, ScheduledNotification } from '@/lib/notifications';
import { AuthProvider, useAuth } from '@/lib/auth';
import { AppLockProvider, useAppLock } from '@/lib/appLock';
import { LockScreen } from '@/components/LockScreen';
import { ActivityIndicator, View } from 'react-native';
import { theme } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

// Replace with your actual Sentry DSN (Settings → Projects → Client Keys in sentry.io).
// Free tier is enough for a solo/small-scale app. Sentry.init no-ops safely without a
// real DSN, so this is safe to leave as a placeholder until you create a project.
Sentry.init({
  dsn: 'YOUR_SENTRY_DSN_HERE',
  tracesSampleRate: 0.2,
  enabled: !__DEV__, // don't spam Sentry with local dev errors
});

function AppShell() {
  useFrameworkReady();
  const [banners, setBanners] = useState<ScheduledNotification[]>([]);
  const { session, loading } = useAuth();
  const { isLocked } = useAppLock();
  const segments = useSegments();
  const router = useRouter();

  const [fontsLoaded, fontError] = useFonts({
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    if (loading || !fontsLoaded) return;
    const inAuthGroup = segments[0] === 'login' || segments[0] === 'auth';

    if (!session && !inAuthGroup) {
      router.replace('/login');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [session, loading, segments, fontsLoaded, router]);

  const poll = useCallback(() => {
    pollDueNotifications().then((due) => {
      if (due.length > 0) {
        setBanners((prev) => [...prev, ...due]);
      }
    });
  }, []);

  useEffect(() => {
    poll();
    const interval = setInterval(poll, 60_000);
    return () => clearInterval(interval);
  }, [poll]);

  const dismiss = useCallback((id: string) => {
    setBanners((prev) => prev.filter((b) => b.id !== id));
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={theme.primaryLight} size="large" />
      </View>
    );
  }

  if (session && isLocked) {
    return <LockScreen />;
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="investment/[id]" />
        <Stack.Screen name="tax-summary" />
        <Stack.Screen name="+not-found" />
      </Stack>
      <NotificationBanner banners={banners} onDismiss={dismiss} />
      <StatusBar style="light" />
    </>
  );
}

function RootLayout() {
  return (
    <AuthProvider>
      <AppLockProvider>
        <AppShell />
      </AppLockProvider>
    </AuthProvider>
  );
}

// Wrapping the default export with Sentry captures render-time crashes automatically.
export default Sentry.wrap(RootLayout);
