import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { supabase, Profile } from './supabase';

WebBrowser.maybeCompleteAuthSession();

const GUEST_EMAIL_KEY = 'mt_guest_email';
const GUEST_PASSWORD_KEY = 'mt_guest_password';

function randomId(len = 12): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

async function getOrCreateGuestCredentials(): Promise<{ email: string; password: string }> {
  // Try platform-secure storage first (native), then localStorage (web).
  let email: string | null = null;
  let password: string | null = null;

  if (Platform.OS !== 'web' && await SecureStore.isAvailableAsync()) {
    email = await SecureStore.getItemAsync(GUEST_EMAIL_KEY);
    password = await SecureStore.getItemAsync(GUEST_PASSWORD_KEY);
  } else if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    email = localStorage.getItem(GUEST_EMAIL_KEY);
    password = localStorage.getItem(GUEST_PASSWORD_KEY);
  }

  if (email && password) return { email, password };

  const id = randomId();
  email = `guest_${id}@maturitytrack.local`;
  password = randomId(24) + 'A1!';

  if (Platform.OS !== 'web' && await SecureStore.isAvailableAsync()) {
    await SecureStore.setItemAsync(GUEST_EMAIL_KEY, email);
    await SecureStore.setItemAsync(GUEST_PASSWORD_KEY, password);
  } else if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    localStorage.setItem(GUEST_EMAIL_KEY, email);
    localStorage.setItem(GUEST_PASSWORD_KEY, password);
  }

  return { email, password };
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      console.warn('profile fetch error', error.message);
      return;
    }
    setProfile(data as Profile | null);
  }, []);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!mounted) return;
      if (error) {
        console.warn('getSession error', error.message);
      }
      setSession(data.session ?? null);
      if (data.session?.user) {
        await fetchProfile(data.session.user.id);
      }
      setLoading(false);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, sess) => {
      (async () => {
        setSession(sess ?? null);
        if (sess?.user) {
          await fetchProfile(sess.user.id);
        } else {
          setProfile(null);
        }
      })();
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signInWithGoogle = useCallback(async () => {
    try {
      setLoading(true);

      const redirectTo =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.origin + '/auth/callback'
          : makeRedirectUri({ path: 'auth/callback' });

      if (Platform.OS === 'web') {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo },
        });
        if (error) throw error;
        return;
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;
      if (!data?.url) throw new Error('No OAuth URL returned');

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

      if (result.type === 'success' && 'url' in result) {
        const url = new URL(result.url);
        const params = new URLSearchParams(url.hash.replace(/^#/, ''));
        const access_token = params.get('access_token');
        const refresh_token = params.get('refresh_token');
        const expires_in = params.get('expires_in');
        const token_type = params.get('token_type');

        if (access_token && refresh_token) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token,
            refresh_token,
            expires_in: expires_in ? parseInt(expires_in, 10) : undefined,
            token_type: token_type ?? 'bearer',
          } as any);
          if (sessionError) throw sessionError;
        }
      }
    } catch (err: any) {
      console.warn('Google sign-in error:', err?.message ?? err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const continueAsGuest = useCallback(async () => {
    try {
      setLoading(true);

      // 1. Try anonymous sign-in (if enabled in Supabase dashboard).
      const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously();
      if (!anonError && anonData.session) {
        return; // onAuthStateChange will pick up the session
      }

      // 2. Fall back to a persistent guest email/password account.
      const { email, password } = await getOrCreateGuestCredentials();

      // Try signing in first (account may already exist from a previous session).
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (!signInError) return;

      // If sign-in failed because the account doesn't exist, sign up.
      if (signInError.message.toLowerCase().includes('invalid login') ||
          signInError.message.toLowerCase().includes('not confirmed') === false) {
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: 'Guest', provider: 'guest' } },
        });
        if (signUpError) throw signUpError;
        // Email confirmation is OFF by default in Bolt's Supabase, so this should
        // immediately create a session. If not, try signing in once more.
        if (!signUpData.session) {
          const { error: retryError } = await supabase.auth.signInWithPassword({ email, password });
          if (retryError) throw retryError;
        }
      } else {
        throw signInError;
      }
    } catch (err: any) {
      console.warn('Guest sign-in error:', err?.message ?? err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSession(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      signInWithGoogle,
      continueAsGuest,
      signOut,
    }),
    [session, profile, loading, signInWithGoogle, continueAsGuest, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
