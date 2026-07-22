import { useMemo, useState, useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, TextInput, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Header } from '@/components/Header';
import { InvestmentCard } from '@/components/InvestmentCard';
import { useInvestments } from '@/hooks/useInvestments';
import { theme } from '@/lib/theme';
import { CATEGORIES, totalInvested as totalInvestedCalc } from '@/lib/finance';
import { InvestmentCategory } from '@/lib/supabase';
import { Plus } from 'lucide-react-native';

type Filter = 'ALL' | InvestmentCategory;

export default function InvestmentsScreen() {
  const { investments, loading, error, refetch, deleteInvestment } = useInvestments();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [search, setSearch] = useState('');

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const filtered = useMemo(() => {
    let list = investments;
    if (filter !== 'ALL') list = list.filter((i) => i.category === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((i) => (i.institution || '').toLowerCase().includes(q) || (i.type || '').toLowerCase().includes(q));
    }
    return list;
  }, [investments, filter, search]);

  const availableCategories = useMemo(() => {
    const set = new Set(investments.map((i) => i.category));
    return CATEGORIES.filter((c) => set.has(c.key));
  }, [investments]);

  const totals = useMemo(() => {
    const totalInvested = investments.reduce((s, inv) => s + totalInvestedCalc(inv), 0);
    const upcoming = [...investments]
      .filter((i) => new Date(i.maturity_date) >= new Date(new Date().toISOString().slice(0,10)))
      .sort((a, b) => new Date(a.maturity_date).getTime() - new Date(b.maturity_date).getTime())[0];
    return { totalInvested, upcoming };
  }, [investments]);

  const handleEdit = (id: string) => {
    router.push(`/investment/${id}`);
  };

  const handleDelete = async (id: string) => {
    Alert.alert('Delete investment?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteInvestment(id);
          } catch (err: any) {
            Alert.alert('Error', err?.message ?? 'Failed to delete');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <Header title="Investments" subtitle={`${investments.length} total`} />

      {/* Summary header */}
      <View style={styles.summary}>
        <View>
          <Text style={styles.summaryLabel}>Total invested</Text>
          <Text style={styles.summaryValue}>₹{Math.round(totals.totalInvested).toLocaleString('en-IN')}</Text>
        </View>
        <View>
          <Text style={styles.summaryLabel}>Next maturity</Text>
          <Text style={styles.summaryValue}>{totals.upcoming ? `${totals.upcoming.institution} • ${totals.upcoming.maturity_date}` : '—'}</Text>
        </View>
      </View>

      {/* Search + Filters */}
      <View style={{ paddingHorizontal: 20 }}>
        <TextInput
          placeholder="Search institution or type"
          placeholderTextColor={theme.textMuted}
          value={search}
          onChangeText={setSearch}
          style={styles.search}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom : 12, paddingVertical: 6, marginBottom: 6, marginTop: 6, backgroundColor: 'white'  }}>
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

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100,  backgroundColor: 'red' }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refetch} tintColor={theme.primaryLight} />}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={theme.primaryLight} style={{ marginTop: 32 }} />
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No investments yet</Text>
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
  summary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: theme.surface,
    margin: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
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
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',

    alignContent: 'center',
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    marginRight: 10,marginBottom: 6, marginTop: 6
  },

  filterPillActive: {
    backgroundColor: `${theme.primary}20`, // subtle tint
    borderColor: theme.primary,
  },

  filterText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: theme.textSecondary,
  },

  filterTextActive: {
    color: theme.primary,
  },
  filterDot: { width: 8, height: 8, borderRadius: 4, paddingHorizontal : 4, marginRight: 6 },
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
    shadowColor: theme.primary,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
