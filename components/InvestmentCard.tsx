import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/lib/theme';
import { Investment } from '@/lib/supabase';
import { categoryMeta, daysUntil, formatCurrency, formatDate, maturityAmount, totalInvested } from '@/lib/finance';
import { ChevronRight, RefreshCw } from 'lucide-react-native';

interface Props {
  investment: Investment;
  onPress?: () => void;
  onReinvest?: () => void;
}

export function InvestmentCard({ investment: inv, onPress, onReinvest }: Props) {
  const dUntil = daysUntil(inv.maturity_date);
  const matured = dUntil < 0;
  const dueSoon = dUntil >= 0 && dUntil <= 2;
  const meta = categoryMeta(inv.category);
  const accent = meta.color;

  const maturity = inv.maturity_amount ?? maturityAmount(inv);
  const invested = totalInvested(inv);
  const gain = maturity - invested;
  const gainPct = invested > 0 ? (gain / invested) * 100 : 0;

  const statusLabel = matured
    ? 'Matured'
    : dUntil === 0
    ? 'Today'
    : dueSoon
    ? `${dUntil}d left`
    : `${dUntil}d left`;

  const statusColor = matured ? theme.error : dueSoon ? theme.warning : theme.textMuted;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}>
      <View style={styles.topRow}>
        <View style={styles.typeGroup}>
          <View style={[styles.dot, { backgroundColor: accent }]} />
          <Text style={styles.institution} numberOfLines={1}>{inv.institution}</Text>
        </View>
        <Text style={[styles.status, { color: statusColor }]}>{statusLabel}</Text>
      </View>

      <Text style={styles.category}>{meta.short}</Text>

      <View style={styles.valueRow}>
        <Text style={styles.maturityValue}>{formatCurrency(maturity)}</Text>
        <Text style={[styles.gainValue, { color: gain >= 0 ? theme.accent : theme.error }]}>
          {gain >= 0 ? '+' : ''}{gainPct.toFixed(1)}%
        </Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Invested {formatCurrency(invested)}</Text>
        <Text style={styles.footerDot}>·</Text>
        <Text style={styles.footerText}>{formatDate(inv.maturity_date)}</Text>
      </View>

      {matured && onReinvest ? (
        <Pressable
          style={styles.reinvestBtn}
          onPress={(e) => {
            e.stopPropagation?.();
            onReinvest();
          }}>
          <RefreshCw color={theme.primaryLight} size={13} />
          <Text style={styles.reinvestText}>Reinvest</Text>
        </Pressable>
      ) : (
        <ChevronRight color={theme.textMuted} size={16} style={styles.chevron} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 20,
    backgroundColor: theme.surface,
    borderRadius: 20,
    padding: 18,
    marginBottom: 12,
  },
  cardPressed: {
    backgroundColor: theme.surfaceAlt,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  institution: {
    color: theme.text,
    fontFamily: 'Inter-SemiBold',
    fontSize: 16,
    flexShrink: 1,
  },
  status: {
    fontFamily: 'Inter-Medium',
    fontSize: 12,
  },
  category: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
    marginLeft: 16,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 14,
  },
  maturityValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 24,
    letterSpacing: -0.5,
  },
  gainValue: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 6,
  },
  footerText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
  },
  footerDot: {
    color: theme.textMuted,
    fontSize: 12,
  },
  chevron: {
    position: 'absolute',
    right: 16,
    top: 18,
    opacity: 0.4,
  },
  reinvestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(96,165,250,0.14)',
    borderRadius: 12,
    paddingVertical: 10,
    marginTop: 14,
    gap: 6,
  },
  reinvestText: {
    color: theme.primaryLight,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
  },
});
