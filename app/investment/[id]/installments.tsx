import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { supabase, Investment, Installment } from '@/lib/supabase';
import { categoryMeta, formatCurrency, formatDate, daysUntil } from '@/lib/finance';
import { getInstallments, setInstallmentPaid } from '@/lib/installments';
import { theme } from '@/lib/theme';
import { ArrowLeft, Check, Circle } from 'lucide-react-native';

export default function InstallmentScheduleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [inv, setInv] = useState<Investment | null>(null);
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data: invData, error: invErr } = await supabase.from('investments').select('*').eq('id', id).maybeSingle();
      if (invErr) throw new Error(invErr.message);
      if (invData) setInv(invData as Investment);
      const list = await getInstallments(id);
      setInstallments(list);
    } catch (err: any) {
      setLoadError(err?.message ?? 'Could not load the installment schedule');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const performToggle = async (inst: Installment) => {
    setTogglingId(inst.id);
    try {
      await setInstallmentPaid(inst, !inst.paid);
      const refreshed = await getInstallments(inst.investment_id);
      setInstallments(refreshed);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Could not update installment');
    } finally {
      setTogglingId(null);
    }
  };

  // Guarded: bails if a toggle is already in flight, so tap-spam can't queue
  // multiple requests or spawn stacked confirmation dialogs.
  const confirmToggle = (inst: Installment) => {
    if (togglingId) return;
    if (inst.paid) {
      Alert.alert(
        'Mark as unpaid?',
        `This will undo #${inst.period_index} (${formatDate(inst.due_date)}) and reduce your Total Invested figure.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Mark unpaid', style: 'destructive', onPress: () => performToggle(inst) },
        ]
      );
    } else {
      Alert.alert(
        'Mark as paid?',
        `Confirm you've deposited ${formatCurrency(inst.amount)} for #${inst.period_index} (due ${formatDate(inst.due_date)}).`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Mark paid', onPress: () => performToggle(inst) },
        ]
      );
    }
  };

  const grouped = useMemo(() => {
    if (!inv) return [];
    const isRD = inv.category === 'RD';
    if (!isRD) {
      // PPF/SSS are already one row per year — no need to sub-group.
      return [{ year: null as string | null, items: installments }];
    }
    const map = new Map<string, Installment[]>();
    for (const inst of installments) {
      const year = inst.due_date.slice(0, 4);
      if (!map.has(year)) map.set(year, []);
      map.get(year)!.push(inst);
    }
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([year, items]) => ({ year, items }));
  }, [installments, inv]);

  if (loading) {
    return (
      <View style={styles.screen}>
        <ActivityIndicator color={theme.primaryLight} style={{ marginTop: 80 }} />
      </View>
    );
  }

  if (loadError || !inv) {
    return (
      <View style={styles.screen}>
        <View style={styles.topBar}>
          <Pressable style={styles.iconBtn} onPress={() => router.back()}>
            <ArrowLeft color={theme.text} size={20} />
          </Pressable>
        </View>
        <View style={{ paddingHorizontal: 20, marginTop: 20 }}>
          <Text style={{ color: theme.error, fontFamily: 'Inter-Regular', fontSize: 14, marginBottom: 16 }}>
            {loadError ?? 'Investment not found.'}
          </Text>
          <Pressable style={styles.iconBtn} onPress={load}>
            <Text style={{ color: theme.text, fontSize: 12 }}>Retry</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const meta = categoryMeta(inv.category);
  const paidCount = installments.filter((i) => i.paid).length + 1;
  const totalCount = installments.length + 1;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <ArrowLeft color={theme.text} size={20} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Installment Schedule</Text>
          <Text style={styles.subtitle}>{inv.institution} · {meta.label}</Text>
        </View>
      </View>

      <View style={styles.progressBar}>
        <Text style={styles.progressText}>{paidCount} of {totalCount} paid</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        <View style={styles.row}>
          <Check color={theme.accent} size={18} />
          <Text style={styles.rowText}>Opening deposit — {formatDate(inv.start_date)}</Text>
          <Text style={styles.rowAmount}>{formatCurrency(inv.principal)}</Text>
        </View>

        {grouped.map((group) => (
          <View key={group.year ?? 'all'}>
            {group.year ? <Text style={styles.yearLabel}>{group.year}</Text> : null}
            {group.items.map((inst) => {
              const overdue = !inst.paid && daysUntil(inst.due_date) < 0;
              const dueSoon = !inst.paid && daysUntil(inst.due_date) >= 0 && daysUntil(inst.due_date) <= 2;
              return (
                <Pressable
                  key={inst.id}
                  style={[styles.row, togglingId === inst.id && { opacity: 0.6 }]}
                  onPress={() => confirmToggle(inst)}
                  disabled={togglingId === inst.id}>
                  {togglingId === inst.id ? (
                    <ActivityIndicator color={theme.textMuted} size="small" />
                  ) : inst.paid ? (
                    <Check color={theme.accent} size={18} />
                  ) : (
                    <Circle color={overdue ? theme.error : theme.textMuted} size={18} />
                  )}
                  <Text
                    style={[
                      styles.rowText,
                      overdue && { color: theme.error },
                      dueSoon && { color: theme.warning },
                    ]}>
                    #{inst.period_index} — {formatDate(inst.due_date)}
                    {overdue ? ' (overdue)' : ''}
                  </Text>
                  <Text style={styles.rowAmount}>{formatCurrency(inst.amount)}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 12,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.border,
  },
  title: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 17,
  },
  subtitle: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  progressBar: {
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  progressText: {
    color: theme.textMuted,
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
  },
  yearLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 16,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomColor: theme.border,
    borderBottomWidth: 1,
  },
  rowText: {
    flex: 1,
    color: theme.text,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  rowAmount: {
    color: theme.textMuted,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
  },
});
