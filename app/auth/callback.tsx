import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { theme } from '@/lib/theme';

export default function AuthCallback() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // detectSessionInUrl is enabled on the supabase client, so the token in the
      // URL hash is consumed automatically. Give it a tick, then check for a session.
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;

      if (data.session) {
        // If this page is open in a popup/new tab (opened via window.open for OAuth
        // in the framed Bolt preview), close it and let the original tab pick up
        // the session via Supabase's cross-tab storage listener.
        if (typeof window !== 'undefined' && window.opener && !window.opener.closed) {
          try {
            window.opener.focus();
          } catch {}
          setTimeout(() => window.close(), 100);
          return;
        }
        // Otherwise (same-tab navigation), redirect into the app.
        setTimeout(() => router.replace('/(tabs)'), 200);
      } else {
        // Sometimes the session isn't set yet — wait briefly and retry.
        setTimeout(async () => {
          const { data: retry } = await supabase.auth.getSession();
          if (cancelled) return;
          if (retry.session) {
            if (typeof window !== 'undefined' && window.opener && !window.opener.closed) {
              try {
                window.opener.focus();
              } catch {}
              setTimeout(() => window.close(), 100);
              return;
            }
            router.replace('/(tabs)');
          } else {
            setError('Sign-in timed out. Please try again.');
            setTimeout(() => router.replace('/login'), 1200);
          }
        }, 1000);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <View style={styles.container}>
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : (
        <>
          <ActivityIndicator color={theme.primaryLight} size="large" />
          <Text style={styles.text}>Finishing sign-in…</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  text: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
  },
  errorText: {
    color: theme.error,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    paddingHorizontal: 32,
    textAlign: 'center',
  },
});
