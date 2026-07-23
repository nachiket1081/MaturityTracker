import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Header } from '@/components/Header';
import { theme } from '@/lib/theme';
import { getAllNotifications, clearAllNotifications, ScheduledNotification } from '@/lib/notifications';
import { formatDate } from '@/lib/finance';
import { Bell, BellRing, Mail, Trash } from 'lucide-react-native';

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

function readPrefs(): Prefs {
  if (Platform.OS !== 'web') return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

function writePrefs(p: Prefs) {
  if (Platform.OS !== 'web') return;
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

export default function SettingsScreen() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [notifications, setNotifications] = useState<ScheduledNotification[]>([]);

  useEffect(() => {
    setPrefs(readPrefs());
  }, []);

  const refresh = useCallback(() => {
    setNotifications(getAllNotifications().sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)));
  }, []);

  useFocusEffect(refresh);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handler = () => refresh();
    window.addEventListener('maturity-notifications-changed', handler);
    return () => window.removeEventListener('maturity-notifications-changed', handler);
  }, [refresh]);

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
              onPress={() => {
                clearAllNotifications();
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
