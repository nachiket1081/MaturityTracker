import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/lib/auth';
import { Header } from '@/components/Header';
import { theme } from '@/lib/theme';
import { LogOut, Mail, Shield, User } from 'lucide-react-native';

export default function ProfileScreen() {
  const { user, profile, signOut } = useAuth();
  const router = useRouter();

  const handleSignOut = () => {
    signOut().then(() => {
      router.replace('/login');
    });
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Investor';
  const email = profile?.email || user?.email || '';

  return (
    <View style={styles.screen}>
      <Header title="Profile" subtitle="Your account" />
      <View style={{ paddingHorizontal: 20 }}>
        <View style={styles.profileCard}>
          {profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.email}>{email}</Text>
            {profile?.provider ? (
              <View style={styles.providerPill}>
                <Shield color={theme.accent} size={11} />
                <Text style={styles.providerText}>Signed in with {profile.provider}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.infoCard}>
          <InfoRow icon={<User color={theme.textMuted} size={16} />} label="User ID" value={user?.id ? user.id.slice(0, 8) + '…' : '-'} />
          <View style={styles.divider} />
          <InfoRow icon={<Mail color={theme.textMuted} size={16} />} label="Email" value={email || '-'} />
        </View>

        <Pressable style={styles.signOutBtn} onPress={handleSignOut}>
          <LogOut color={theme.error} size={18} />
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>

        <Text style={styles.footerNote}>
          Your investments are private and secured with row-level security. Only you can see your data.
        </Text>
      </View>
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      {icon}
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: theme.border,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 28,
  },
  name: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 20,
  },
  email: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginTop: 2,
  },
  providerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16,185,129,0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
    gap: 4,
  },
  providerText: {
    color: theme.accent,
    fontFamily: 'Inter-Bold',
    fontSize: 11,
  },
  infoCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 4,
    marginTop: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  infoLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 13,
    marginLeft: 10,
  },
  infoValue: {
    color: theme.text,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    flex: 1,
    textAlign: 'right',
  },
  divider: {
    height: 1,
    backgroundColor: theme.border,
    marginHorizontal: 14,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderRadius: 14,
    paddingVertical: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.3)',
    gap: 8,
  },
  signOutText: {
    color: theme.error,
    fontFamily: 'Inter-Bold',
    fontSize: 15,
  },
  footerNote: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 24,
    paddingHorizontal: 16,
  },
});
