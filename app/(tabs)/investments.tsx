import { useMemo, useState, useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Header } from '@/components/Header';
import { InvestmentCard } from '@/components/InvestmentCard';
import { useInvestments } from '@/hooks/useInvestments';
import { theme } from '@/lib/theme';
import { CATEGORIES } from '@/lib/finance';
import { InvestmentCategory } from '@/lib/supabase';
import { Plus } from 'lucide-react-native';

type Filter = 'ALL' | InvestmentCategory;

export default function InvestmentsScreen() {
  const { investments, loading, error, refetch } = useInvestments();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('ALL');

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const filtered = useMemo(() => {
    if (filter === 'ALL') return investments;
    return investments.filter((i) => i.category === filter);
  }, [investments, filter]);

  const availableCategories = useMemo(() => {
    const set = new Set(investments.map((i) => i.category));
    return CATEGORIES.filter((c) => set.has(c.key));
  }, [investments]);

  return (
    <View style={styles.screen}>
      <Header title="Investments" subtitle={`${investments.length} total`} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}>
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
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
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
          <InvestmentCard investment={item} onPress={() => router.push(`/investment/${item.id}`)} />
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
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.border,
    marginRight: 8,
    gap: 6,
  },
  filterPillActive: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  filterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filterText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 13,
  },
  filterTextActive: {
    color: theme.text,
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
