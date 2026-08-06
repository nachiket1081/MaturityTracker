import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { supabase, Investment, Installment } from './supabase';
import { ensurePermission } from './notifications';

// Builds the expected installment schedule for a recurring investment.
// RD: one entry per month, starting the month after start_date (the start_date deposit
//     itself is the first installment, already implicitly "paid" by opening the account).
// PPF/SSS: one entry per year.
export function generateInstallmentDates(inv: Pick<Investment, 'category' | 'start_date' | 'term_months' | 'principal'>): {
  period_index: number;
  due_date: string;
  amount: number;
}[] {
  const start = new Date(inv.start_date + 'T00:00:00');
  const entries: { period_index: number; due_date: string; amount: number }[] = [];

  if (inv.category === 'RD') {
    for (let i = 1; i <= inv.term_months; i++) {
      const d = new Date(start);
      d.setMonth(d.getMonth() + i);
      entries.push({ period_index: i, due_date: d.toISOString().slice(0, 10), amount: inv.principal });
    }
  } else if (inv.category === 'PPF' || inv.category === 'SSS') {
    const years = Math.max(Math.round(inv.term_months / 12), 1);
    for (let i = 1; i <= years; i++) {
      const d = new Date(start);
      d.setFullYear(d.getFullYear() + i);
      entries.push({ period_index: i, due_date: d.toISOString().slice(0, 10), amount: inv.principal });
    }
  }

  return entries;
}

// Creates the installment rows in the DB right after a recurring investment is added.
// The first installment (the deposit made when opening the account) is not included here —
// investments.paid_installments starts at 1 to represent that opening deposit.
export async function createInstallmentSchedule(investment: Investment): Promise<void> {
  const schedule = generateInstallmentDates(investment);
  if (schedule.length === 0) return;

  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return;

  const rows = schedule.map((s) => ({
    investment_id: investment.id,
    user_id: userId,
    period_index: s.period_index,
    due_date: s.due_date,
    amount: s.amount,
    paid: false,
    paid_date: null,
  }));

  const { error: insertError } = await supabase.from('investment_installments').insert(rows);
  if (insertError) {
    throw new Error(`Could not create installment schedule: ${insertError.message}`);
  }

  // The opening deposit counts as installment #1 already paid.
  const { error: updateError } = await supabase
    .from('investments')
    .update({ paid_installments: 1 })
    .eq('id', investment.id);
  if (updateError) {
    throw new Error(`Schedule created, but failed to record opening deposit: ${updateError.message}`);
  }

  // Fire-and-forget: scheduling native reminders (one call per period) shouldn't block
  // the save — a 12-month RD would otherwise mean 12+ sequential awaited native calls
  // before the screen can navigate away.
  syncInstallmentReminders(investment.id, rows as any).catch(() => {
    // Non-fatal — reminders just won't be scheduled; the in-app schedule is unaffected.
  });
}

export async function getInstallments(investmentId: string): Promise<Installment[]> {
  const { data, error } = await supabase
    .from('investment_installments')
    .select('*')
    .eq('investment_id', investmentId)
    .order('period_index', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as Installment[]) ?? [];
}

// Toggles an installment's paid state, keeps investments.paid_installments in sync
// (used for the total-invested-so-far calculation), and re-syncs reminders so a
// just-paid installment's reminder gets cancelled.
export async function setInstallmentPaid(installment: Installment, paid: boolean): Promise<void> {
  const { error } = await supabase
    .from('investment_installments')
    .update({ paid, paid_date: paid ? new Date().toISOString().slice(0, 10) : null })
    .eq('id', installment.id);
  if (error) throw new Error(error.message);

  const { count } = await supabase
    .from('investment_installments')
    .select('*', { count: 'exact', head: true })
    .eq('investment_id', installment.investment_id)
    .eq('paid', true);

  // +1 to account for the opening deposit, which isn't a row in this table.
  const paidCount = (count ?? 0) + 1;

  await supabase.from('investments').update({ paid_installments: paidCount }).eq('id', installment.investment_id);

  const updated = await getInstallments(installment.investment_id);
  syncInstallmentReminders(installment.investment_id, updated).catch(() => {
    // Non-fatal
  });
}

// Reminds the user ~2 days before each unpaid, future installment is due.
// Reschedules from scratch each time it's called so paid/edited installments don't
// leave stale reminders behind.
export async function syncInstallmentReminders(
  investmentId: string,
  installments: Pick<Installment, 'id' | 'period_index' | 'due_date' | 'paid'>[]
): Promise<void> {
  if (Platform.OS === 'web') return;

  // Cancel any previously scheduled installment reminders for this investment.
  for (const inst of installments) {
    try {
      await Notifications.cancelScheduledNotificationAsync(`${investmentId}-inst-${inst.period_index}`);
    } catch {
      // nothing scheduled, ignore
    }
  }

  const granted = await ensurePermission();
  if (!granted) return;

  const { data: investment } = await supabase.from('investments').select('institution, category').eq('id', investmentId).maybeSingle();
  const institution = investment?.institution ?? 'your account';
  const label = investment?.category === 'RD' ? 'RD installment' : 'contribution';

  for (const inst of installments) {
    if (inst.paid) continue;
    const due = new Date(inst.due_date + 'T09:00:00');
    due.setDate(due.getDate() - 2); // remind 2 days before
    if (due.getTime() < Date.now() - 60_000) continue; // already in the past

    try {
      await Notifications.scheduleNotificationAsync({
        identifier: `${investmentId}-inst-${inst.period_index}`,
        content: {
          title: `${label} due soon`,
          body: `Your payment at ${institution} is due on ${inst.due_date}.`,
        },
        trigger: due,
      });
    } catch {
      // scheduling failure — non-fatal, the in-app schedule list still shows it as due
    }
  }
}

export async function deleteInstallmentSchedule(investmentId: string): Promise<void> {
  const { data } = await supabase.from('investment_installments').select('period_index').eq('investment_id', investmentId);
  if (Platform.OS !== 'web' && data) {
    for (const row of data) {
      try {
        await Notifications.cancelScheduledNotificationAsync(`${investmentId}-inst-${row.period_index}`);
      } catch {
        // ignore
      }
    }
  }
  await supabase.from('investment_installments').delete().eq('investment_id', investmentId);
}
