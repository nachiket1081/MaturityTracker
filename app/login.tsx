import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { theme } from '@/lib/theme';
import { Bell, ShieldCheck, TrendingUp, Wallet } from 'lucide-react-native';

export default function LoginScreen() {
  const { signInWithGoogle, continueAsGuest, loading, session } = useAuth();

  useEffect(() => {
    if (session) setWaitingForGoogle(false);
  }, [session]);
  const [busy, setBusy] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [waitingForGoogle, setWaitingForGoogle] = useState(false);

  const handleSignIn = async () => {
    setBusy(true);
    setWaitingForGoogle(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setWaitingForGoogle(false);
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    setGuestBusy(true);
    setGuestError(null);
    try {
      await continueAsGuest();
    } catch (err: any) {
      setGuestError(err?.message ?? 'Could not sign in as guest');
    } finally {
      setGuestBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <View style={styles.logoWrap}>
          <Wallet color="#fff" size={28} />
        </View>
        <Text style={styles.appName}>MaturityTrack</Text>
        <Text style={styles.tagline}>Track every debt investment. Never miss a maturity.</Text>
      </View>

      <View style={styles.features}>
        <Feature icon={<TrendingUp color={theme.accent} size={18} />} title="Full portfolio dashboard" subtitle="FD, RD, PPF, NSC, bonds & more" />
        <Feature icon={<Bell color={theme.primaryLight} size={18} />} title="Maturity reminders" subtitle="2 days before and on the day" />
        <Feature icon={<ShieldCheck color="#F59E0B" size={18} />} title="Secure Google sign-in" subtitle="Your data, private to you" />
      </View>

      <Pressable style={[styles.googleBtn, (busy || loading) && styles.googleBtnDisabled]} onPress={handleSignIn} disabled={busy || loading}>
        {(busy || loading) ? (
          <ActivityIndicator color={theme.text} />
        ) : (
          <>
            <GoogleG />
            <Text style={styles.googleBtnText}>Continue with Google</Text>
          </>
        )}
      </Pressable>

      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <Pressable
        style={[styles.guestBtn, (guestBusy || loading) && styles.googleBtnDisabled]}
        onPress={handleGuest}
        disabled={guestBusy || loading}>
        {(guestBusy || loading) ? (
          <ActivityIndicator color={theme.primaryLight} />
        ) : (
          <Text style={styles.guestBtnText}>Continue as Guest</Text>
        )}
      </Pressable>

      {guestError ? (
        <Text style={styles.guestError}>{guestError}</Text>
      ) : null}

      {waitingForGoogle ? (
        <Text style={styles.googleHint}>
          A new tab opened for Google sign-in. Complete it there — you'll come back here automatically.
        </Text>
      ) : null}

      <Text style={styles.footnote}>
        Guest mode creates a private account on this device so your investments stay saved. You can link Google later.
      </Text>
    </ScrollView>
  );
}

function Feature({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <View style={styles.feature}>
      <View style={styles.featureIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureSub}>{subtitle}</Text>
      </View>
    </View>
  );
}

function GoogleG() {
  return (
    <View style={styles.googleG}>
      <Text style={styles.googleGText}>G</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: theme.bg,
    padding: 24,
    justifyContent: 'center',
  },
  hero: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    shadowColor: theme.primary,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  appName: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 32,
    letterSpacing: -0.5,
  },
  tagline: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 20,
  },
  features: {
    marginBottom: 32,
    gap: 12,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: theme.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  featureTitle: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 15,
  },
  featureSub: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.surface,
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 10,
  },
  guestBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: theme.primaryLight,
  },
  guestBtnText: {
    color: theme.primaryLight,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.border,
  },
  dividerText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginHorizontal: 12,
  },
  guestError: {
    color: theme.error,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 20,
  },
  googleBtnDisabled: {
    opacity: 0.6,
  },
  googleBtnText: {
    color: theme.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
  },
  googleG: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleGText: {
    color: '#4285F4',
    fontFamily: 'Inter-Bold',
    fontSize: 16,
  },
  footnote: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: 20,
  },
  googleHint: {
    color: theme.primaryLight,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 24,
  },
});
