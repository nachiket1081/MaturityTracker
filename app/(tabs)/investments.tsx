import { useMemo, useState, useCallback } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { InvestmentCard } from '@/components/InvestmentCard';
import { useInvestments } from '@/hooks/useInvestments';
import { theme } from '@/lib/theme';
import { CATEGORIES, isMatured, totalInvested as totalInvestedCalc } from '@/lib/finance';
import { InvestmentCategory, Investment } from '@/lib/supabase';
import { exportInvestmentsAsCSV } from '@/lib/export';
import { Plus, Download, SlidersHorizontal, Check, AlertCircle } from 'lucide-react-native';

type Filter = 'ALL' | InvestmentCategory;
type SortKey = 'maturity_asc' | 'maturity_desc' | 'amount_desc' | 'amount_asc';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'maturity_asc', label: 'Soonest to mature' },
  { key: 'maturity_desc', label: 'Latest to mature' },
  { key: 'amount_desc', label: 'Highest amount' },
  { key: 'amount_asc', label: 'Lowest amount' },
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
  const [sheetOpen, setSheetOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const matured = useMemo(() => investments.filter(isMatured), [investments]);

  const filtered = useMemo(() => {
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
    return { totalInvested };
  }, [investments]);

  const activeFilterCount = (filter !== 'ALL' ? 1 : 0) + (sort !== 'maturity_asc' ? 1 : 0);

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
      <ScrollView
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refetch} tintColor={theme.primaryLight} />}
        stickyHeaderIndices={[1]}>
        {/* Title + summary — flat, no boxed card */}
        <View style={styles.header}>
          <Text style={styles.title}>Investments</Text>
          <View style={styles.summaryRow}>
            <View>
              <Text style={styles.summaryLabel}>Total invested</Text>
              <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            ₹{Math.round(totals.totalInvested).toLocaleString('en-IN')}
          </Text>
            </View>
            <Pressable style={styles.exportBtn} onPress={handleExport} disabled={exporting}>
              {exporting ? <ActivityIndicator color={theme.textMuted} size="small" /> : <Download color={theme.textMuted} size={18} />}
            </Pressable>
          </View>
        </View>

        {/* Sticky search + filter row */}
        <View style={styles.stickyBar}>
          <View style={styles.searchBox}>
            <TextInput
              placeholder="Search"
              placeholderTextColor={theme.textMuted}
              value={search}
              onChangeText={setSearch}
              style={styles.searchInput}
            />
          </View>
          <Pressable style={styles.filterBtn} onPress={() => setSheetOpen(true)}>
            <SlidersHorizontal color={theme.text} size={16} />
            {activeFilterCount > 0 ? (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>

        {/* Matured — flat section, no boxed container */}
        {matured.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeading}>
              <AlertCircle color={theme.warning} size={15} />
              <Text style={styles.sectionHeadingText}>Needs action · {matured.length} matured</Text>
            </View>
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

        {error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : null}

        <View style={styles.section}>
          {matured.length > 0 ? (
            <Text style={styles.sectionHeadingText2}>Active · {filtered.length}</Text>
          ) : null}
          {!loading && filtered.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No active investments</Text>
              <Text style={styles.emptyText}>Tap + to add your first investment.</Text>
            </View>
          ) : (
            filtered.map((item) => (
              <InvestmentCard key={item.id} investment={item} onPress={() => router.push(`/investment/${item.id}`)} />
            ))
          )}
        </View>
      </ScrollView>

      <Pressable style={styles.fab} onPress={() => router.push('/(tabs)/add')}>
        <Plus color={theme.text} size={24} />
      </Pressable>

      {sheetOpen ? (
        <Pressable style={styles.sheetOverlay} onPress={() => setSheetOpen(false)}>
          <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.sheetHandle} />

            <Text style={styles.sheetLabel}>Category</Text>
            <View style={styles.chipWrap}>
              <Pressable
                style={[styles.chip, filter === 'ALL' && styles.chipActive]}
                onPress={() => setFilter('ALL')}>
                <Text style={[styles.chipText, filter === 'ALL' && styles.chipTextActive]}>All</Text>
              </Pressable>
              {availableCategories.map((c) => (
                <Pressable
                  key={c.key}
                  style={[styles.chip, filter === c.key && styles.chipActive]}
                  onPress={() => setFilter(c.key)}>
                  <Text style={[styles.chipText, filter === c.key && styles.chipTextActive]}>{c.short}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={[styles.sheetLabel, { marginTop: 20 }]}>Sort by</Text>
            {SORT_OPTIONS.map((opt) => (
              <Pressable key={opt.key} style={styles.sortRow} onPress={() => setSort(opt.key)}>
                <Text style={styles.sortRowText}>{opt.label}</Text>
                {sort === opt.key ? <Check color={theme.primaryLight} size={18} /> : null}
              </Pressable>
            ))}

            <Pressable style={styles.doneBtn} onPress={() => setSheetOpen(false)}>
              <Text style={styles.doneBtnText}>Done</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg },
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
  },
  title: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 28,
    letterSpacing: -0.5,
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  summaryLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginBottom: 4,
  },
  summaryValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 30,
    letterSpacing: -0.5,
  },
  exportBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: theme.bg,
  },
  searchBox: {
    flex: 1,
    backgroundColor: theme.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  searchInput: {
    color: theme.text,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
  },
  filterBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: theme.primary,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  filterBadgeText: {
    color: theme.text,
    fontSize: 10,
    fontFamily: 'Inter-Bold',
  },
  section: {
    marginTop: 8,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    marginBottom: 10,
    marginTop: 4,
  },
  sectionHeadingText: {
    color: theme.warning,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
  },
  sectionHeadingText2: {
    color: theme.textMuted,
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  errorText: {
    color: theme.error,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  emptyBox: {
    alignItems: 'center',
    marginTop: 40,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    color: theme.text,
    fontFamily: 'Inter-SemiBold',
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
  sheetOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: theme.surface,
  },
  chipActive: {
    backgroundColor: theme.primary,
  },
  chipText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Medium',
    fontSize: 13,
  },
  chipTextActive: {
    color: theme.text,
  },
  sortRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  sortRowText: {
    color: theme.text,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
  },
  doneBtn: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  doneBtnText: {
    color: theme.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 15,
  },
});
