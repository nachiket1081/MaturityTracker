import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { supabase, Profile } from './supabase';

const GUEST_EMAIL_KEY = 'mt_guest_email';
const GUEST_PASSWORD_KEY = 'mt_guest_password';

// TODO: replace with your actual Google "Web application" OAuth client ID
// (same one entered in Supabase → Authentication → Providers → Google → Client IDs)
const GOOGLE_WEB_CLIENT_ID = '747002631913-su8h38r2hfksi5kes6mgn34i0udedboj.apps.googleusercontent.com';

GoogleSignin.configure({
  webClientId: GOOGLE_WEB_CLIENT_ID,
});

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

  if (Platform.OS !== 'web' && (await SecureStore.isAvailableAsync())) {
    email = await SecureStore.getItemAsync(GUEST_EMAIL_KEY);
    password = await SecureStore.getItemAsync(GUEST_PASSWORD_KEY);
  } else if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
    email = localStorage.getItem(GUEST_EMAIL_KEY);
    password = localStorage.getItem(GUEST_PASSWORD_KEY);
  }

  if (email && password) return { email, password };

  const id = randomId();
  email = `guest_${id}@maturitytrack.app`;
  password = randomId(24) + 'A1!';

  if (Platform.OS !== 'web' && (await SecureStore.isAvailableAsync())) {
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

      await GoogleSignin.hasPlayServices();
      const userInfo = await GoogleSignin.signIn();
      const idToken = userInfo.data?.idToken;

      if (!idToken) {
        throw new Error('No ID token returned from Google sign-in');
      }

      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });
      if (error) throw error;
      // onAuthStateChange will fire and update session/profile state.
    } catch (err: any) {
      if (err?.code === statusCodes.SIGN_IN_CANCELLED) {
        // User closed the picker — not a real error, just bail quietly.
        return;
      }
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

      // 2. Fall back to a persistent guest email/password account. The edge function
      //    handles signup + auto-confirming the email (in case email confirmation is ON)
      //    + signing in, then returns access/refresh tokens we can use to set the session.
      const { email, password } = await getOrCreateGuestCredentials();

      const { data, error } = await supabase.functions.invoke('guest-signup', {
        body: { email, password },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (!data?.access_token || !data?.refresh_token) {
        throw new Error('Guest sign-in did not return a session');
      }

      const { error: sessionError } = await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_in: data.expires_in,
      } as any);
      if (sessionError) throw sessionError;
      // onAuthStateChange will fire and update state.
    } catch (err: any) {
      console.warn('Guest sign-in error:', err?.message ?? err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await GoogleSignin.signOut();
    } catch {
      // ignore — user may not have signed in via Google
    }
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
