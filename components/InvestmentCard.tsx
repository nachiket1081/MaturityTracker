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
    ? 'Matures today'
    : dueSoon
    ? `Matures in ${dUntil}d`
    : `${dUntil}d left`;

  const statusColor = matured ? theme.error : dueSoon ? theme.warning : theme.textMuted;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      onPress={onPress}>
      <View style={styles.cardHeader}>
        <View style={[styles.categoryPill, { backgroundColor: accent + '1A' }]}>
          <View style={[styles.categoryDot, { backgroundColor: accent }]} />
          <Text style={[styles.categoryText, { color: accent }]}>{meta.short}</Text>
        </View>
        <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
      </View>

      <Text style={styles.institution} numberOfLines={1}>{inv.institution}</Text>

      <View style={styles.valueRow}>
        <View style={styles.valueBlock}>
          <Text style={styles.valueLabel}>Maturity</Text>
          <Text style={styles.maturityValue}>{formatCurrency(maturity)}</Text>
        </View>
        <View style={styles.valueBlockRight}>
          <Text style={styles.valueLabel}>Gain</Text>
          <Text style={[styles.gainValue, { color: gain >= 0 ? theme.accent : theme.error }]}>
            {gain >= 0 ? '+' : ''}{formatCurrency(gain)}
          </Text>
          <Text style={styles.gainPct}>{gainPct.toFixed(1)}%</Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.footerText}>Invested {formatCurrency(invested)}</Text>
        <Text style={styles.footerText}>{formatDate(inv.maturity_date)}</Text>
      </View>

      {matured && onReinvest ? (
        <Pressable
          style={styles.reinvestBtn}
          onPress={(e) => {
            e.stopPropagation?.();
            onReinvest();
          }}>
          <RefreshCw color={theme.text} size={14} />
          <Text style={styles.reinvestText}>Reinvest</Text>
        </Pressable>
      ) : null}

      <ChevronRight color={theme.textMuted} size={18} style={styles.chevron} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 20,
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.border,
    position: 'relative',
  },
  cardPressed: {
    backgroundColor: theme.surfaceAlt,
    borderColor: theme.primary,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  categoryDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  categoryText: {
    fontFamily: 'Inter-Bold',
    fontSize: 11,
  },
  statusText: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
  },
  institution: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 17,
    marginBottom: 14,
  },
  valueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  valueBlock: {
    flex: 1,
  },
  valueBlockRight: {
    alignItems: 'flex-end',
  },
  valueLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginBottom: 3,
  },
  maturityValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    letterSpacing: -0.5,
  },
  gainValue: {
    fontFamily: 'Inter-Bold',
    fontSize: 15,
  },
  gainPct: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginTop: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopColor: theme.border,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  footerText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
  },
  chevron: {
    position: 'absolute',
    right: 14,
    top: 16,
    opacity: 0.5,
  },
  reinvestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primary,
    borderRadius: 10,
    paddingVertical: 9,
    marginTop: 10,
    gap: 6,
  },
  reinvestText: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 13,
  },
});
