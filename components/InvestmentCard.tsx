import { Pressable, StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { theme } from '@/lib/theme';
import { Investment } from '@/lib/supabase';
import { categoryMeta, daysUntil, formatCurrency, formatDate, maturityAmount, totalInvested } from '@/lib/finance';
import { ChevronRight, Pencil, Trash2 } from 'lucide-react-native';

interface Props {
  investment: Investment;
  onPress?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function InvestmentCard({ investment: inv, onPress, onEdit, onDelete }: Props) {
  const dUntil = daysUntil(inv.maturity_date);
  const matured = dUntil < 0;
  const dueSoon = dUntil >= 0 && dUntil <= 2;
  const meta = categoryMeta(inv.category);
  const accent = meta.color;

  const badgeStyle = matured ? styles.badgeMatured : dueSoon ? styles.badgeDue : styles.badgeActive;
  const badgeText = matured
    ? 'Matured'
    : dueSoon
    ? dUntil === 0
      ? 'Matures today'
      : `Matures in ${dUntil}d`
    : `${dUntil}d left`;

  const maturity = inv.maturity_amount ?? maturityAmount(inv);
  const invested = totalInvested(inv);
  const gain = maturity - invested;

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={[styles.leftBar, { backgroundColor: accent }]} />
      <View style={styles.body}>
        <View style={styles.rowTop}>
          <View style={styles.titleWrap}>
            <View style={[styles.typePill, { backgroundColor: accent + '22' }]}>
              <Text style={[styles.typeText, { color: accent }]}>{meta.short}</Text>
            </View>
            <Text style={styles.institution} numberOfLines={1}>{inv.institution}</Text>
          </View>
          <View style={[styles.badge, badgeStyle]}>
            <Text style={styles.badgeText2}>{badgeText}</Text>
          </View>
        </View>

        <View style={styles.metrics}>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Invested</Text>
            <Text style={styles.metricValue}>{formatCurrency(invested)}</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Maturity</Text>
            <Text style={styles.metricValue}>{formatCurrency(maturity)}</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Gain</Text>
            <Text style={[styles.metricValue, { color: theme.accent }]}>{formatCurrency(gain)}</Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Starts {formatDate(inv.start_date)}</Text>
          <Text style={styles.footerText}>Matures {formatDate(inv.maturity_date)}</Text>
        </View>
      </View>

      <View style={styles.actions}>
        {onEdit ? (
          <TouchableOpacity onPress={onEdit} style={styles.iconBtn}>
            <Pencil color={theme.textMuted} size={18} />
          </TouchableOpacity>
        ) : null}
        {onDelete ? (
          <TouchableOpacity onPress={onDelete} style={styles.iconBtn}>
            <Trash2 color={theme.error} size={18} />
          </TouchableOpacity>
        ) : null}
        <ChevronRight color={theme.textMuted} size={20} style={styles.chevron} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    // backgroundColor: theme.surface,
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.border,
    backgroundColor: 'blue'
  },
  leftBar: {
    width: 4,
  },
  body: {
    flex: 1,
    padding: 14,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  typePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 8,
  },
  typeText: {
    fontFamily: 'Inter-Bold',
    fontSize: 11,
    fontWeight: '700',
  },
  institution: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeActive: {
    backgroundColor: 'rgba(154,166,194,0.15)',
  },
  badgeDue: {
    backgroundColor: 'rgba(245,158,11,0.18)',
  },
  badgeMatured: {
    backgroundColor: 'rgba(239,68,68,0.18)',
  },
  badgeText2: {
    fontFamily: 'Inter-Bold',
    fontSize: 11,
    color: theme.text,
  },
  metrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  metric: {
    flex: 1,
  },
  metricLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 11,
    marginBottom: 2,
  },
  metricValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopColor: theme.border,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  footerText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 11,
  },
  actions: {
    alignSelf: 'center',
    marginRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    padding: 8,
    marginHorizontal: 2,
    borderRadius: 8,
  },
  chevron: {
    marginLeft: 4,
  },
});
