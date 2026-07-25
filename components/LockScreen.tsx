import { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Lock } from 'lucide-react-native';
import { useAppLock } from '@/lib/appLock';
import { theme } from '@/lib/theme';

export function LockScreen() {
  const { unlock } = useAppLock();

  // Prompt automatically as soon as the lock screen appears,
  // so the user doesn't have to tap anything on a normal open.
  useEffect(() => {
    unlock();
  }, [unlock]);

  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Lock color={theme.primaryLight} size={40} />
      </View>
      <Text style={styles.title}>MaturityTrack Locked</Text>
      <Text style={styles.subtitle}>Unlock to view your investments</Text>

      <Pressable style={styles.button} onPress={unlock}>
        <Text style={styles.buttonText}>Unlock</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    color: theme.text,
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: 'Inter-Medium',
    fontSize: 14,
    color: theme.textMuted,
    marginBottom: 28,
  },
  button: {
    backgroundColor: theme.primaryLight,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
  },
  buttonText: {
    fontFamily: 'Inter-Bold',
    fontSize: 15,
    color: theme.bg,
  },
});
