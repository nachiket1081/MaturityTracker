import { useCallback, useEffect, useState } from 'react';
import { Alert, ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { Header } from '@/components/Header';
import { theme } from '@/lib/theme';
import { getAllNotifications, clearAllNotifications, sendTestNotification, ScheduledNotification } from '@/lib/notifications';
import { formatDate } from '@/lib/finance';
import { Bell, BellRing, Mail, Trash, FileText, Shield, ChevronRight } from 'lucide-react-native';

const PRIVACY_POLICY_URL = 'https://sites.google.com/view/maturitytrack-privacy';

const PREF_KEY = 'maturitytrack_prefs_v1';

interface Prefs {
  twoDayReminder: boolean;
  dayOfReminder: boolean;
  emailPhase2: boolean;
}

const DEFAULT_PREFS: Prefs = {
  twoDayReminder: true,
  dayOfReminder: true,
  emailPhase2: false,
};

async function readPrefs(): Promise<Prefs> {
  try {
    const raw = await AsyncStorage.getItem(PREF_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

async function writePrefs(p: Prefs): Promise<void> {
  try {
    await AsyncStorage.setItem(PREF_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

export default function SettingsScreen() {
  const router = useRouter();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [notifications, setNotifications] = useState<ScheduledNotification[]>([]);
  const [testingNotif, setTestingNotif] = useState(false);

  useEffect(() => {
    readPrefs().then(setPrefs);
  }, []);

  const refresh = useCallback(() => {
    getAllNotifications().then((list) => {
      setNotifications([...list].sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)));
    });
  }, []);

  useFocusEffect(refresh);

  const update = (key: keyof Prefs, value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    writePrefs(next);
  };

  const pending = notifications.filter((n) => !n.fired);
  const fired = notifications.filter((n) => n.fired);

  return (
    <View style={styles.screen}>
      <Header title="Settings" subtitle="Notifications & preferences" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        <Text style={styles.sectionLabel}>Reminders</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: 'rgba(245,158,11,0.18)' }]}>
                <Bell color={theme.warning} size={18} />
              </View>
              <View>
                <Text style={styles.rowTitle}>2 days before maturity</Text>
                <Text style={styles.rowSub}>Get a heads-up reminder</Text>
              </View>
            </View>
            <Switch
              value={prefs.twoDayReminder}
              onValueChange={(v) => update('twoDayReminder', v)}
              trackColor={{ false: theme.border, true: theme.primary }}
              thumbColor="#fff"
            />
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: 'rgba(59,130,246,0.18)' }]}>
                <BellRing color={theme.primaryLight} size={18} />
              </View>
              <View>
                <Text style={styles.rowTitle}>On maturity day</Text>
                <Text style={styles.rowSub}>Notify when it matures</Text>
              </View>
            </View>
            <Switch
              value={prefs.dayOfReminder}
              onValueChange={(v) => update('dayOfReminder', v)}
              trackColor={{ false: theme.border, true: theme.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>Phase 2 — Email</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: 'rgba(16,185,129,0.18)' }]}>
                <Mail color={theme.accent} size={18} />
              </View>
              <View>
                <Text style={styles.rowTitle}>Email reminders</Text>
                <Text style={styles.rowSub}>Coming soon — server-side email</Text>
              </View>
            </View>
            <Switch
              value={prefs.emailPhase2}
              onValueChange={(v) => update('emailPhase2', v)}
              trackColor={{ false: theme.border, true: theme.accent }}
              thumbColor="#fff"
            />
          </View>
        </View>

        <Text style={styles.sectionLabel}>Tools</Text>
        <View style={styles.card}>
          <Pressable style={styles.row} onPress={() => router.push('/tax-summary')}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: 'rgba(59,130,246,0.18)' }]}>
                <FileText color={theme.primaryLight} size={18} />
              </View>
              <View>
                <Text style={styles.rowTitle}>Tax Summary</Text>
                <Text style={styles.rowSub}>Estimated interest income by financial year</Text>
              </View>
            </View>
            <ChevronRight color={theme.textMuted} size={18} />
          </Pressable>
          <Pressable style={[styles.row, styles.notifBorder]} onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: 'rgba(154,166,194,0.18)' }]}>
                <Shield color={theme.textMuted} size={18} />
              </View>
              <View>
                <Text style={styles.rowTitle}>Privacy Policy</Text>
                <Text style={styles.rowSub}>How your data is used</Text>
              </View>
            </View>
            <ChevronRight color={theme.textMuted} size={18} />
          </Pressable>
          <Pressable
            style={[styles.row, styles.notifBorder]}
            disabled={testingNotif}
            onPress={async () => {
              setTestingNotif(true);
              const result = await sendTestNotification();
              setTestingNotif(false);
              if (result.ok) {
                Alert.alert('Test notification scheduled', 'You should see it in about 10 seconds — check your notification shade.');
              } else {
                Alert.alert('Could not send test notification', result.reason ?? 'Unknown error');
              }
            }}>
            <View style={styles.rowLeft}>
              <View style={[styles.iconWrap, { backgroundColor: 'rgba(16,185,129,0.18)' }]}>
                <BellRing color={theme.accent} size={18} />
              </View>
              <View>
                <Text style={styles.rowTitle}>Send Test Notification</Text>
                <Text style={styles.rowSub}>Fires in ~10 seconds — verifies notifications work</Text>
              </View>
            </View>
            {testingNotif ? <ActivityIndicator color={theme.textMuted} size="small" /> : <ChevronRight color={theme.textMuted} size={18} />}
          </Pressable>
        </View>

        <Text style={styles.sectionLabel}>Scheduled Reminders ({pending.length})</Text>
        {pending.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No reminders scheduled.</Text>
          </View>
        ) : (
          <View style={styles.card}>
            {pending.map((n, i) => (
              <View key={n.id} style={[styles.notifRow, i < pending.length - 1 ? styles.notifBorder : null]}>
                <View style={[styles.notifDot, { backgroundColor: n.triggerKey === 'maturity-2d' ? theme.warning : theme.primary }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.notifTitle}>{n.title}</Text>
                  <Text style={styles.notifBody} numberOfLines={1}>{n.body}</Text>
                </View>
                <Text style={styles.notifDate}>{formatDate(n.scheduledFor.slice(0, 10))}</Text>
              </View>
            ))}
          </View>
        )}

        {fired.length > 0 ? (
          <>
            <Text style={styles.sectionLabel}>Recently Fired ({fired.length})</Text>
            <View style={styles.card}>
              {fired.slice(-5).reverse().map((n, i) => (
                <View key={n.id} style={[styles.notifRow, i < Math.min(5, fired.length) - 1 ? styles.notifBorder : null, { opacity: 0.6 }]}>
                  <View style={[styles.notifDot, { backgroundColor: theme.textMuted }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.notifTitle}>{n.title}</Text>
                    <Text style={styles.notifBody} numberOfLines={1}>{n.body}</Text>
                  </View>
                  <Text style={styles.notifDate}>{formatDate(n.scheduledFor.slice(0, 10))}</Text>
                </View>
              ))}
            </View>
            <Pressable
              style={styles.clearBtn}
              onPress={async () => {
                await clearAllNotifications();
                refresh();
              }}>
              <Trash color={theme.error} size={16} />
              <Text style={styles.clearBtnText}>Clear reminder history</Text>
            </Pressable>
          </>
        ) : null}

        <Text style={styles.footerNote}>
          MaturityTrack · Phase 1 · Local in-app reminders. Email integration arrives in Phase 2.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  sectionLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 22,
    marginBottom: 8,
  },
  card: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: theme.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowTitle: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 15,
  },
  rowSub: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: theme.border,
    marginHorizontal: 14,
  },
  emptyCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.border,
  },
  emptyText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  notifBorder: {
    borderBottomColor: theme.border,
    borderBottomWidth: 1,
  },
  notifDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  notifTitle: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  notifBody: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  notifDate: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 11,
    marginLeft: 8,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
  },
  clearBtnText: {
    color: theme.error,
    fontFamily: 'Inter-Bold',
    fontSize: 13,
    marginLeft: 8,
  },
  footerNote: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 28,
    paddingHorizontal: 20,
  },
});
