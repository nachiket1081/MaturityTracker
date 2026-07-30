import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Stack } from 'expo-router';
import { theme } from '@/lib/theme';
import { useInvestments } from '@/hooks/useInvestments';
import { financialYearOf, formatCurrency, maturityAmount, totalInvested } from '@/lib/finance';
import { ArrowLeft, Info } from 'lucide-react-native';

export default function TaxSummaryScreen() {
  const router = useRouter();
  const { investments, loading } = useInvestments();

  const byYear = useMemo(() => {
    const map = new Map<string, { interest: number; count: number }>();
    for (const inv of investments) {
      const maturity = inv.maturity_amount ?? maturityAmount(inv);
      const invested = totalInvested(inv);
      const interest = maturity - invested;
      const fy = financialYearOf(inv.maturity_date);
      const entry = map.get(fy) ?? { interest: 0, count: 0 };
      entry.interest += interest;
      entry.count += 1;
      map.set(fy, entry);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)); // most recent FY first
  }, [investments]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <ArrowLeft color={theme.text} size={20} />
        </Pressable>
        <Text style={styles.title}>Tax Summary</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        <View style={styles.disclaimer}>
          <Info color={theme.textMuted} size={16} />
          <Text style={styles.disclaimerText}>
            This is an estimate based on your entered rates, grouped by the financial year each
            investment matures in. It is not tax advice — actual taxable interest, TDS, and
            slab-based liability depend on your full income and should be confirmed with a CA
            or your bank/post office statements.
          </Text>
        </View>

        {loading ? (
          <Text style={styles.emptyText}>Loading…</Text>
        ) : byYear.length === 0 ? (
          <Text style={styles.emptyText}>No investments yet.</Text>
        ) : (
          byYear.map(([fy, data]) => {
            const estimatedTDS = data.interest * 0.1; // common flat estimate for FD/RD interest
            return (
              <View key={fy} style={styles.yearCard}>
                <View style={styles.yearHeader}>
                  <Text style={styles.yearLabel}>FY {fy}</Text>
                  <Text style={styles.yearCount}>{data.count} investment{data.count === 1 ? '' : 's'} maturing</Text>
                </View>
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Estimated interest income</Text>
                  <Text style={styles.rowValue}>{formatCurrency(data.interest)}</Text>
                </View>
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>Estimated TDS (10%)</Text>
                  <Text style={[styles.rowValue, { color: theme.warning }]}>{formatCurrency(estimatedTDS)}</Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  disclaimer: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: theme.border,
  },
  disclaimerText: {
    flex: 1,
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  emptyText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 40,
  },
  yearCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  yearHeader: {
    marginBottom: 10,
  },
  yearLabel: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 18,
  },
  yearCount: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  rowLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  rowValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
});
