import { useMemo } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Header } from '@/components/Header';
import { InvestmentCard } from '@/components/InvestmentCard';
import { useInvestments } from '@/hooks/useInvestments';
import { useAuth } from '@/lib/auth';
import { theme } from '@/lib/theme';
import { CATEGORIES, categoryMeta, daysUntil, formatCurrency, formatDate, isMatured, maturityAmount, totalInvested } from '@/lib/finance';
import { CalendarClock, Plus, TrendingUp, Wallet } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';

export default function DashboardScreen() {
  const { investments, loading, error, refetch } = useInvestments();
  const { profile, user } = useAuth();
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const totals = useMemo(() => {
    let invested = 0;
    let maturity = 0;
    let gain = 0;
    for (const inv of investments) {
      if (isMatured(inv)) continue; // matured investments no longer count toward active totals
      const inv_invested = totalInvested(inv);
      const inv_maturity = inv.maturity_amount ?? maturityAmount(inv);
      invested += inv_invested;
      maturity += inv_maturity;
      // Only count "gain" for lump-sum investments or fully-paid recurring ones —
      // for an in-progress RD/PPF/SSS, maturity − invested is mostly future
      // installments you haven't paid yet, not actual growth.
      const meta = categoryMeta(inv.category);
      if (!meta.isRecurring) {
        gain += inv_maturity - inv_invested;
      }
    }
    return { invested, maturity, gain };
  }, [investments]);

  const byCategory = useMemo(() => {
    const map = new Map<string, { count: number; invested: number; maturity: number }>();
    for (const inv of investments) {
      const m = inv.maturity_amount ?? maturityAmount(inv);
      const invested = totalInvested(inv);
      const cur = map.get(inv.category) ?? { count: 0, invested: 0, maturity: 0 };
      cur.count += 1;
      cur.invested += invested;
      cur.maturity += m;
      map.set(inv.category, cur);
    }
    return CATEGORIES.map((c) => ({ meta: c, ...(map.get(c.key) ?? { count: 0, invested: 0, maturity: 0 }) }))
      .filter((c) => c.count > 0);
  }, [investments]);

  const upcoming = useMemo(() => {
    return investments
      .filter((i) => daysUntil(i.maturity_date) >= 0)
      .slice(0, 5);
  }, [investments]);

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Investor';

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refetch} tintColor={theme.primaryLight} />}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.userName}>{displayName}</Text>
          </View>
          <Pressable onPress={() => router.push('/(tabs)/profile')}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
              </View>
            )}
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <View style={styles.heroIconWrap}>
              <Wallet color={theme.text} size={20} />
            </View>
            <Text style={styles.heroLabel}>Total Invested</Text>
          </View>
          <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {formatCurrency(totals.invested)}
          </Text>
          <View style={styles.heroDivider} />
          <View style={styles.heroSubRow}>
            <View style={styles.heroSubItem}>
              <TrendingUp color={theme.accent} size={16} />
              <View style={{ marginLeft: 8 }}>
                <Text style={styles.heroSubLabel}>Maturity Value</Text>
                <Text style={styles.heroSubValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {formatCurrency(totals.maturity)}
                </Text>
              </View>
            </View>
            <View style={styles.heroSubItem}>
              <View style={[styles.miniPill, { backgroundColor: 'rgba(16,185,129,0.2)' }]}>
                <Text style={[styles.miniPillText, { color: theme.accent }]}>+{formatCurrency(totals.gain)}</Text>
              </View>
            </View>
          </View>
        </View>

        {byCategory.length > 0 ? (
          <>
            <Text style={styles.sectionLabel}>By Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, marginBottom: 8 }}>
              {byCategory.map((c) => (
                <View key={c.meta.key} style={[styles.catCard, { borderColor: c.meta.color + '55' }]}>
                  <View style={[styles.catDot, { backgroundColor: c.meta.color }]} />
                  <Text style={styles.catLabel}>{c.meta.short}</Text>
                  <Text style={styles.catValue}>{formatCurrency(c.invested)}</Text>
                  <Text style={styles.catCount}>{c.count} {c.count === 1 ? 'item' : 'items'}</Text>
                </View>
              ))}
            </ScrollView>
          </>
        ) : null}

        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleWrap}>
            <CalendarClock color={theme.primaryLight} size={18} />
            <Text style={styles.sectionTitle}>Upcoming Maturities</Text>
          </View>
          <Pressable onPress={() => router.push('/(tabs)/investments')}>
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>

        {loading && investments.length === 0 ? (
          <ActivityIndicator color={theme.primaryLight} style={{ marginTop: 24 }} />
        ) : upcoming.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No upcoming maturities</Text>
            <Text style={styles.emptyText}>Add an investment to start tracking.</Text>
            <Pressable style={styles.addBtn} onPress={() => router.push('/(tabs)/add')}>
              <Plus color={theme.text} size={16} />
              <Text style={styles.addBtnText}>Add Investment</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={upcoming}
            keyExtractor={(item) => item.id}
            ItemSeparatorComponent={() => <View style={{ height: 4 }} />}
            renderItem={({ item }) => (
              <InvestmentCard investment={item} onPress={() => router.push(`/investment/${item.id}`)} />
            )}
            scrollEnabled={false}
          />
        )}
      </ScrollView>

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
  scrollContent: {
    paddingBottom: 100,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 56,
    marginBottom: 12,
  },
  greeting: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  userName: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    marginTop: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontFamily: 'Inter-Bold',
    fontSize: 18,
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
  heroCard: {
    marginHorizontal: 20,
    backgroundColor: theme.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.border,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  heroIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  heroLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 13,
  },
  heroValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 34,
    letterSpacing: -1,
    marginTop: 4,
  },
  heroDivider: {
    height: 1,
    backgroundColor: theme.border,
    marginVertical: 16,
  },
  heroSubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroSubItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroSubLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 11,
  },
  heroSubValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 15,
  },
  miniPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  miniPillText: {
    fontFamily: 'Inter-Bold',
    fontSize: 13,
  },
  sectionLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 20,
  },
  catCard: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 12,
    marginRight: 10,
    borderWidth: 1,
    width: 130,
  },
  catDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginBottom: 8,
  },
  catLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 11,
  },
  catValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    marginTop: 2,
  },
  catCount: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 17,
    marginLeft: 8,
  },
  seeAll: {
    color: theme.primaryLight,
    fontFamily: 'Inter-Bold',
    fontSize: 13,
  },
  emptyBox: {
    marginHorizontal: 20,
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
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
    marginBottom: 16,
  },
  addBtn: {
    flexDirection: 'row',
    backgroundColor: theme.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  addBtnText: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 13,
    marginLeft: 6,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 84,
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
