import { Platform } from 'react-native';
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

function readStore(): NotificationStore {
  if (Platform.OS !== 'web') return { notifications: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { notifications: [] };
    return JSON.parse(raw) as NotificationStore;
  } catch {
    return { notifications: [] };
  }
}

function writeStore(store: NotificationStore) {
  if (Platform.OS !== 'web') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('maturity-notifications-changed'));
    }
  } catch {
    // ignore
  }
}

export function getPendingNotifications(): ScheduledNotification[] {
  return readStore().notifications.filter((n) => !n.fired);
}

export function getAllNotifications(): ScheduledNotification[] {
  return readStore().notifications;
}

export function clearAllNotifications() {
  writeStore({ notifications: [] });
}

export function syncNotificationsForInvestment(inv: Investment) {
  const store = readStore();
  // Remove existing notifications for this investment
  store.notifications = store.notifications.filter((n) => n.investmentId !== inv.id);

  const d = daysUntil(inv.maturity_date);
  // Schedule 2-day-before and day-of notifications, but only if they're still in the future.
  const triggers: { key: string; offset: number }[] = [
    { key: 'maturity-2d', offset: -2 },
    { key: 'maturity-0d', offset: 0 },
  ];

  for (const t of triggers) {
    const targetDay = d + t.offset;
    // Only schedule if it's today or in the future (targetDay >= 0).
    // If targetDay === 0, it should fire today.
    if (targetDay >= 0) {
      const targetDate = new Date(inv.maturity_date + 'T09:00:00');
      targetDate.setDate(targetDate.getDate() + t.offset);
      const title = t.offset === -2 ? 'Maturity in 2 days' : 'Maturity today';
      const body = `${inv.type} at ${inv.institution} matures on ${inv.maturity_date}`;
      store.notifications.push({
        id: `${inv.id}-${t.key}`,
        investmentId: inv.id,
        triggerKey: t.key,
        title,
        body,
        scheduledFor: targetDate.toISOString(),
        fired: false,
      });
    }
  }

  writeStore(store);
}

export function removeNotificationsForInvestment(investmentId: string) {
  const store = readStore();
  store.notifications = store.notifications.filter((n) => n.investmentId !== investmentId);
  writeStore(store);
}

// Returns any notifications that should fire now (scheduled time has passed and not yet fired).
export function pollDueNotifications(): ScheduledNotification[] {
  const store = readStore();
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
  if (changed) writeStore(store);
  return due;
}
