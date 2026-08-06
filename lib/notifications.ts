import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Investment } from './supabase';
import { daysUntil } from './finance';

const STORAGE_KEY = 'maturity_notifications_v1';

export interface ScheduledNotification {
  id: string;
  investmentId: string;
  triggerKey: string; // 'maturity-2d' or 'maturity-0d'
  title: string;
  body: string;
  scheduledFor: string; // ISO date
  fired: boolean;
}

interface NotificationStore {
  notifications: ScheduledNotification[];
}

// Controls how notifications behave while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let permissionChecked = false;

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const existing = await Notifications.getPermissionsAsync();
  let granted = existing.granted;

  if (!granted && !permissionChecked) {
    permissionChecked = true;
    const requested = await Notifications.requestPermissionsAsync();
    granted = requested.granted;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('maturity-reminders', {
      name: 'Maturity Reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  return granted;
}

async function readStore(): Promise<NotificationStore> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return { notifications: [] };
    return JSON.parse(raw) as NotificationStore;
  } catch {
    return { notifications: [] };
  }
}

async function writeStore(store: NotificationStore): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore write failures — the in-app list just won't reflect the latest state
  }
}

// Fires a real OS notification ~10 seconds from now — lets you verify the whole
// pipeline (permission, channel, scheduling, delivery) without waiting for an
// actual investment to approach maturity.
export async function sendTestNotification(): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS === 'web') {
    return { ok: false, reason: 'Test notifications only work on a native build, not web.' };
  }

  const granted = await ensurePermission();
  if (!granted) {
    return { ok: false, reason: 'Notification permission was not granted. Check your phone\'s app settings.' };
  }

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Test reminder',
        body: 'If you see this, MaturityTrack notifications are working.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 10,
        repeats: false,
      },
    });
    return { ok: true };
  } catch (err: any) {
    return { ok: false, reason: err?.message ?? 'Scheduling failed for an unknown reason.' };
  }
}

export async function getPendingNotifications(): Promise<ScheduledNotification[]> {
  const store = await readStore();
  return store.notifications.filter((n) => !n.fired);
}

export async function getAllNotifications(): Promise<ScheduledNotification[]> {
  const store = await readStore();
  return store.notifications;
}

export async function clearAllNotifications(): Promise<void> {
  await writeStore({ notifications: [] });
  if (Platform.OS !== 'web') {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch {
      // ignore
    }
  }
}

export async function syncNotificationsForInvestment(inv: Investment): Promise<void> {
  // Clear any existing reminders for this investment first — both the stored
  // record and, on native, the actual OS-scheduled notification — so re-syncing
  // (e.g. after an edit) doesn't create duplicates.
  await removeNotificationsForInvestment(inv.id);

  const store = await readStore();
  const d = daysUntil(inv.maturity_date);

  const triggers: { key: string; offset: number }[] = [
    { key: 'maturity-2d', offset: -2 },
    { key: 'maturity-0d', offset: 0 },
  ];

  const canScheduleNative = Platform.OS !== 'web' ? await ensurePermission() : false;

  for (const t of triggers) {
    const targetDay = d + t.offset;
    if (targetDay < 0) continue; // that reminder date has already passed

    const targetDate = new Date(inv.maturity_date + 'T09:00:00');
    targetDate.setDate(targetDate.getDate() + t.offset);

    // Don't schedule something already in the past (e.g. today's 9am already went by).
    if (targetDate.getTime() < Date.now() - 60_000) continue;

    const title = t.offset === -2 ? 'Maturity in 2 days' : 'Maturity today';
    const body = `${inv.type} at ${inv.institution} matures on ${inv.maturity_date}`;
    const identifier = `${inv.id}-${t.key}`;

    store.notifications.push({
      id: identifier,
      investmentId: inv.id,
      triggerKey: t.key,
      title,
      body,
      scheduledFor: targetDate.toISOString(),
      fired: false,
    });

    if (canScheduleNative) {
      try {
        await Notifications.scheduleNotificationAsync({
          identifier,
          content: { title, body },
          trigger: targetDate,
        });
      } catch {
        // If native scheduling fails, the reminder still shows in the in-app list below.
      }
    }
  }

  await writeStore(store);
}

export async function removeNotificationsForInvestment(investmentId: string): Promise<void> {
  const store = await readStore();
  const toRemove = store.notifications.filter((n) => n.investmentId === investmentId);
  store.notifications = store.notifications.filter((n) => n.investmentId !== investmentId);
  await writeStore(store);

  if (Platform.OS !== 'web') {
    for (const n of toRemove) {
      try {
        await Notifications.cancelScheduledNotificationAsync(n.id);
      } catch {
        // ignore — nothing to cancel, or already fired
      }
    }
  }
}

// Web-only in-app polling fallback. On native, real OS notifications handle this instead,
// so there's nothing to poll for.
export async function pollDueNotifications(): Promise<ScheduledNotification[]> {
  if (Platform.OS !== 'web') return [];

  const store = await readStore();
  const now = Date.now();
  const due: ScheduledNotification[] = [];
  let changed = false;
  for (const n of store.notifications) {
    if (!n.fired && new Date(n.scheduledFor).getTime() <= now) {
      n.fired = true;
      due.push(n);
      changed = true;
    }
  }
  if (changed) await writeStore(store);
  return due;
}
