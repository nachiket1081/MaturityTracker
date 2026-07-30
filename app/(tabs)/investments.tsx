import { useMemo, useState, useCallback } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Header } from '@/components/Header';
import { InvestmentCard } from '@/components/InvestmentCard';
import { useInvestments } from '@/hooks/useInvestments';
import { theme } from '@/lib/theme';
import { CATEGORIES, isMatured, totalInvested as totalInvestedCalc } from '@/lib/finance';
import { InvestmentCategory, Investment } from '@/lib/supabase';
import { exportInvestmentsAsCSV } from '@/lib/export';
import { Plus, Download, ArrowUpDown, ChevronDown, AlertTriangle } from 'lucide-react-native';

type Filter = 'ALL' | InvestmentCategory;
type SortKey = 'maturity_asc' | 'maturity_desc' | 'amount_desc' | 'amount_asc';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'maturity_asc', label: 'Maturity date (soonest first)' },
  { key: 'maturity_desc', label: 'Maturity date (latest first)' },
  { key: 'amount_desc', label: 'Amount (highest first)' },
  { key: 'amount_asc', label: 'Amount (lowest first)' },
];

function sortInvestments(list: Investment[], sort: SortKey): Investment[] {
  const copy = [...list];
  switch (sort) {
    case 'maturity_asc':
      return copy.sort((a, b) => a.maturity_date.localeCompare(b.maturity_date));
    case 'maturity_desc':
      return copy.sort((a, b) => b.maturity_date.localeCompare(a.maturity_date));
    case 'amount_desc':
      return copy.sort((a, b) => totalInvestedCalc(b) - totalInvestedCalc(a));
    case 'amount_asc':
      return copy.sort((a, b) => totalInvestedCalc(a) - totalInvestedCalc(b));
  }
}

export default function InvestmentsScreen() {
  const { investments, loading, error, refetch } = useInvestments();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('maturity_asc');
  const [sortOpen, setSortOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [maturedExpanded, setMaturedExpanded] = useState(true);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const matured = useMemo(() => investments.filter(isMatured), [investments]);

  const filtered = useMemo(() => {
    // Active list excludes matured items — they live in their own section above.
    let list = investments.filter((i) => !isMatured(i));
    if (filter !== 'ALL') list = list.filter((i) => i.category === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((i) => (i.institution || '').toLowerCase().includes(q) || (i.type || '').toLowerCase().includes(q));
    }
    return sortInvestments(list, sort);
  }, [investments, filter, search, sort]);

  const availableCategories = useMemo(() => {
    const set = new Set(investments.map((i) => i.category));
    return CATEGORIES.filter((c) => set.has(c.key));
  }, [investments]);

  const totals = useMemo(() => {
    const totalInvested = investments
      .filter((inv) => !isMatured(inv))
      .reduce((s, inv) => s + totalInvestedCalc(inv), 0);
    const upcoming = [...investments]
      .filter((i) => new Date(i.maturity_date) >= new Date(new Date().toISOString().slice(0, 10)))
      .sort((a, b) => new Date(a.maturity_date).getTime() - new Date(b.maturity_date).getTime())[0];
    return { totalInvested, upcoming };
  }, [investments]);

  const currentSortLabel = SORT_OPTIONS.find((o) => o.key === sort)?.label ?? '';

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await exportInvestmentsAsCSV(investments);
    } catch (err: any) {
      Alert.alert('Export failed', err?.message ?? 'Could not export investments');
    } finally {
      setExporting(false);
    }
  };

  const goReinvest = (id: string) => {
    router.push(`/(tabs)/add?reinvestFrom=${id}`);
  };

  return (
    <View style={styles.screen}>
      <Header title="Investments" subtitle={`${investments.length} total`} />

      {/* Summary header */}
      <View style={styles.summary}>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLabel}>Total invested</Text>
          <Text style={styles.summaryValue}>₹{Math.round(totals.totalInvested).toLocaleString('en-IN')}</Text>
        </View>
        <View style={styles.summaryCol}>
          <Text style={styles.summaryLabel}>Next maturity</Text>
          <Text style={styles.summaryValue} numberOfLines={1}>
            {totals.upcoming ? `${totals.upcoming.institution} • ${totals.upcoming.maturity_date}` : '—'}
          </Text>
        </View>
        <Pressable style={styles.exportBtn} onPress={handleExport} disabled={exporting}>
          {exporting ? (
            <ActivityIndicator color={theme.text} size="small" />
          ) : (
            <Download color={theme.text} size={18} />
          )}
        </Pressable>
      </View>

      {/* Matured — action needed */}
      {matured.length > 0 ? (
        <View style={styles.maturedSection}>
          <Pressable style={styles.maturedHeader} onPress={() => setMaturedExpanded((v) => !v)}>
            <View style={styles.maturedHeaderLeft}>
              <AlertTriangle color={theme.warning} size={16} />
              <Text style={styles.maturedTitle}>
                Matured — action needed ({matured.length})
              </Text>
            </View>
            <ChevronDown
              color={theme.textMuted}
              size={18}
              style={{ transform: [{ rotate: maturedExpanded ? '180deg' : '0deg' }] }}
            />
          </Pressable>
          {maturedExpanded ? (
            <View style={{ marginTop: 8 }}>
              {matured.map((item) => (
                <InvestmentCard
                  key={item.id}
                  investment={item}
                  onPress={() => router.push(`/investment/${item.id}`)}
                  onReinvest={() => goReinvest(item.id)}
                />
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Search + Filters + Sort */}
      <View style={{ paddingHorizontal: 20 }}>
        <TextInput
          placeholder="Search institution or type"
          placeholderTextColor={theme.textMuted}
          value={search}
          onChangeText={setSearch}
          style={styles.search}
        />
      </View>

      <View style={styles.filterSortRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 12 }}>
          <Pressable
            style={[styles.filterPill, filter === 'ALL' && styles.filterPillActive]}
            onPress={() => setFilter('ALL')}>
            <Text style={[styles.filterText, filter === 'ALL' && styles.filterTextActive]}>All</Text>
          </Pressable>
          {availableCategories.map((c) => (
            <Pressable
              key={c.key}
              style={[styles.filterPill, filter === c.key && [styles.filterPillActive, { borderColor: c.color, backgroundColor: c.color + '22' }]]}
              onPress={() => setFilter(c.key)}>
              <View style={[styles.filterDot, { backgroundColor: c.color }]} />
              <Text style={[styles.filterText, filter === c.key && { color: c.color }]}>{c.short}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <Pressable style={styles.sortBtn} onPress={() => setSortOpen((v) => !v)}>
          <ArrowUpDown color={theme.textMuted} size={14} />
        </Pressable>
      </View>

      {sortOpen ? (
        <View style={styles.sortSheet}>
          {SORT_OPTIONS.map((opt) => (
            <Pressable
              key={opt.key}
              style={styles.sortOption}
              onPress={() => {
                setSort(opt.key);
                setSortOpen(false);
              }}>
              <Text style={[styles.sortOptionText, sort === opt.key && { color: theme.primaryLight }]}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Text style={styles.activeListLabel}>Active ({filtered.length}) · sorted by {currentSortLabel.toLowerCase()}</Text>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 100, marginTop: 4 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refetch} tintColor={theme.primaryLight} />}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={theme.primaryLight} style={{ marginTop: 32 }} />
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No active investments</Text>
              <Text style={styles.emptyText}>Tap + to add your first investment.</Text>
            </View>
          )
        }
        ItemSeparatorComponent={() => <View style={{ height: 4 }} />}
        renderItem={({ item }) => (
          <InvestmentCard
            investment={item}
            onPress={() => router.push(`/investment/${item.id}`)}
          />
        )}
      />

      <Pressable style={styles.fab} onPress={() => router.push('/(tabs)/add')}>
        <Plus color={theme.text} size={24} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  list: {
    flex: 1,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: theme.surface,
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    gap: 10,
  },
  summaryCol: {
    flex: 1,
  },
  summaryLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
  },
  summaryValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
  },
  exportBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: theme.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  maturedSection: {
    marginHorizontal: 20,
    marginBottom: 14,
    backgroundColor: 'rgba(245,158,11,0.08)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    padding: 12,
  },
  maturedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  maturedHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  maturedTitle: {
    color: theme.warning,
    fontFamily: 'Inter-Bold',
    fontSize: 13,
  },
  search: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: theme.border,
    color: theme.text,
    fontFamily: 'Inter-Regular',
  },
  filterSortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 8,
    marginBottom: 4,
    gap: 8,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    alignContent: 'center',
    marginRight: 10,
    gap: 6,
  },
  filterPillActive: {
    backgroundColor: `${theme.primary}20`,
    borderColor: theme.primary,
  },
  filterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filterText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: theme.textSecondary,
  },
  filterTextActive: {
    color: theme.primary,
  },
  sortBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortSheet: {
    marginHorizontal: 20,
    marginBottom: 10,
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    overflow: 'hidden',
  },
  sortOption: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  sortOptionText: {
    color: theme.text,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  activeListLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 20,
    marginTop: 6,
  },
  errorBox: {
    marginHorizontal: 20,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    color: theme.error,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  emptyBox: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginTop: 24,
    marginHorizontal: 20,
    borderWidth: 1,
    borderColor: theme.border,
  },
  emptyTitle: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    marginBottom: 4,
  },
  emptyText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.primary,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
