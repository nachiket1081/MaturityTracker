import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Stack } from 'expo-router';
import { Header } from '@/components/Header';
import { InvestmentForm, FormValues } from '@/components/InvestmentForm';
import { supabase, Investment } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { buildInvestmentInput, categoryMeta, daysUntil, formatCurrency, formatDate, maturityAmount, totalInvested } from '@/lib/finance';
import { syncNotificationsForInvestment, removeNotificationsForInvestment } from '@/lib/notifications';
import { pickReceiptImage, uploadReceipt, getReceiptSignedUrl, deleteReceipt } from '@/lib/receipts';
import { theme } from '@/lib/theme';
import { ArrowLeft, Pencil, Trash2, Paperclip, X } from 'lucide-react-native';

export default function InvestmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [inv, setInv] = useState<Investment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from('investments')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) setError(error.message);
    else if (!data) setError('Investment not found');
    else setInv(data as Investment);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  useEffect(() => {
    if (!inv?.receipt_path) {
      setReceiptUrl(null);
      return;
    }
    getReceiptSignedUrl(inv.receipt_path)
      .then(setReceiptUrl)
      .catch(() => setReceiptUrl(null));
  }, [inv?.receipt_path]);

  const handleAttachReceipt = async () => {
    if (!inv || !user) return;
    try {
      setReceiptBusy(true);
      const picked = await pickReceiptImage();
      if (!picked) return; // user cancelled
      const path = await uploadReceipt(user.id, inv.id, picked);
      const { data, error } = await supabase
        .from('investments')
        .update({ receipt_path: path })
        .eq('id', inv.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      setInv(data as Investment);
    } catch (err: any) {
      Alert.alert('Could not attach receipt', err?.message ?? 'Something went wrong');
    } finally {
      setReceiptBusy(false);
    }
  };

  const handleRemoveReceipt = () => {
    if (!inv?.receipt_path) return;
    Alert.alert('Remove receipt?', 'This will delete the attached image.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteReceipt(inv.receipt_path!);
            const { data, error } = await supabase
              .from('investments')
              .update({ receipt_path: null })
              .eq('id', inv.id)
              .select()
              .single();
            if (error) throw new Error(error.message);
            setInv(data as Investment);
            setReceiptUrl(null);
          } catch (err: any) {
            Alert.alert('Error', err?.message ?? 'Could not remove receipt');
          }
        },
      },
    ]);
  };

  const handleUpdate = async (values: FormValues) => {
    if (!inv) return;
    const input = buildInvestmentInput({
      category: values.category,
      type: values.type || values.category,
      institution: values.institution.trim(),
      principal: parseFloat(values.principal),
      interest_rate: parseFloat(values.interest_rate),
      term_months: parseInt(values.term_months, 10),
      start_date: values.start_date,
      compounding: values.compounding,
      notes: values.notes.trim() || null,
    });
    const { data, error } = await supabase
      .from('investments')
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq('id', inv.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    if (data) {
      const updated = data as Investment;
      setInv(updated);
      await syncNotificationsForInvestment(updated);
    }
    setEditing(false);
  };

  const handleDelete = () => {
    Alert.alert('Delete investment?', 'This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!inv) return;
          const { error } = await supabase.from('investments').delete().eq('id', inv.id);
          if (error) {
            Alert.alert('Error', error.message);
            return;
          }
          await removeNotificationsForInvestment(inv.id);
          router.replace('/(tabs)/investments');
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.screen}>
        <ActivityIndicator color={theme.primaryLight} style={{ marginTop: 80 }} />
      </View>
    );
  }

  if (error || !inv) {
    return (
      <View style={styles.screen}>
        <Header title="Not found" />
        <Text style={styles.errorText}>{error ?? 'Investment not found'}</Text>
      </View>
    );
  }

  const meta = categoryMeta(inv.category);
  const accent = meta.color;
  const maturity = inv.maturity_amount ?? maturityAmount(inv);
  const invested = totalInvested(inv);
  const gain = maturity - invested;
  const dUntil = daysUntil(inv.maturity_date);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={() => router.back()}>
          <ArrowLeft color={theme.text} size={20} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable style={styles.iconBtn} onPress={() => setEditing((e) => !e)}>
          <Pencil color={theme.text} size={18} />
        </Pressable>
        <Pressable style={[styles.iconBtn, { marginLeft: 8 }]} onPress={handleDelete}>
          <Trash2 color={theme.error} size={18} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        {editing ? (
          <>
            <Text style={styles.sectionHeading}>Edit Investment</Text>
            <InvestmentForm initial={inv} onSubmit={handleUpdate} submitLabel="Update Investment" />
          </>
        ) : (
          <>
            <View style={styles.heroCard}>
              <View style={styles.heroRow}>
                <View style={[styles.typePill, { backgroundColor: accent + '22' }]}>
                  <Text style={[styles.typeText, { color: accent }]}>{meta.label}</Text>
                </View>
                <View style={[styles.statusBadge, dUntil < 0 ? styles.badgeMatured : dUntil <= 2 ? styles.badgeDue : styles.badgeActive]}>
                  <Text style={styles.badgeText}>
                    {dUntil < 0 ? 'Matured' : dUntil === 0 ? 'Matures today' : `${dUntil}d left`}
                  </Text>
                </View>
              </View>
              <Text style={styles.institution}>{inv.institution}</Text>
              <Text style={styles.maturityValue}>{formatCurrency(maturity)}</Text>
              <Text style={styles.maturityLabel}>Maturity Value</Text>
            </View>

            <View style={styles.detailCard}>
              <DetailRow label={meta.principalLabel} value={formatCurrency(inv.principal)} />
              <DetailRow label="Total Invested" value={formatCurrency(invested)} />
              <DetailRow label="Interest Rate" value={`${inv.interest_rate}% p.a.`} />
              <DetailRow label="Term" value={`${inv.term_months} months`} />
              <DetailRow label="Compounding" value={inv.compounding} />
              <DetailRow label="Start Date" value={formatDate(inv.start_date)} />
              <DetailRow label="Maturity Date" value={formatDate(inv.maturity_date)} />
              <DetailRow label="Estimated Gain" value={formatCurrency(gain)} highlight />
            </View>

            {inv.notes ? (
              <View style={styles.notesCard}>
                <Text style={styles.notesLabel}>Notes</Text>
                <Text style={styles.notesText}>{inv.notes}</Text>
              </View>
            ) : null}

            <View style={styles.notesCard}>
              <Text style={styles.notesLabel}>Receipt</Text>
              {receiptUrl ? (
                <>
                  <Pressable onPress={() => setViewerOpen(true)}>
                    <Image source={{ uri: receiptUrl }} style={styles.receiptThumb} resizeMode="cover" />
                  </Pressable>
                  <Pressable style={styles.receiptRemoveBtn} onPress={handleRemoveReceipt}>
                    <Text style={styles.receiptRemoveText}>Remove receipt</Text>
                  </Pressable>
                </>
              ) : (
                <Pressable style={styles.attachBtn} onPress={handleAttachReceipt} disabled={receiptBusy}>
                  {receiptBusy ? (
                    <ActivityIndicator color={theme.text} size="small" />
                  ) : (
                    <>
                      <Paperclip color={theme.text} size={16} />
                      <Text style={styles.attachText}>Attach receipt photo</Text>
                    </>
                  )}
                </Pressable>
              )}
            </View>
          </>
        )}
      </ScrollView>

      <Modal visible={viewerOpen} transparent animationType="fade" onRequestClose={() => setViewerOpen(false)}>
        <View style={styles.viewerBackdrop}>
          <Pressable style={styles.viewerClose} onPress={() => setViewerOpen(false)}>
            <X color={theme.text} size={22} />
          </Pressable>
          {receiptUrl ? (
            <Image source={{ uri: receiptUrl }} style={styles.viewerImage} resizeMode="contain" />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

function DetailRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, highlight && { color: theme.accent }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 8,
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
  sectionHeading: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 20,
    marginTop: 8,
    marginBottom: 16,
  },
  heroCard: {
    backgroundColor: theme.surface,
    borderRadius: 20,
    padding: 20,
    marginTop: 8,
    borderWidth: 1,
    borderColor: theme.border,
  },
  heroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  typePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  typeText: {
    fontFamily: 'Inter-Bold',
    fontSize: 12,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  badgeActive: { backgroundColor: 'rgba(154,166,194,0.18)' },
  badgeDue: { backgroundColor: 'rgba(245,158,11,0.2)' },
  badgeMatured: { backgroundColor: 'rgba(239,68,68,0.2)' },
  badgeText: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 11,
  },
  institution: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 22,
    letterSpacing: -0.5,
  },
  maturityValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 36,
    letterSpacing: -1,
    marginTop: 8,
  },
  maturityLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
    marginTop: 4,
  },
  detailCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomColor: theme.border,
    borderBottomWidth: 1,
  },
  detailLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
  },
  detailValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  notesCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: theme.border,
  },
  notesLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 12,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  notesText: {
    color: theme.text,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
  },
  errorText: {
    color: theme.error,
    fontFamily: 'Inter-Regular',
    fontSize: 14,
    padding: 20,
  },
  attachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.primaryDark,
    borderRadius: 12,
    paddingVertical: 12,
    gap: 8,
  },
  attachText: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  receiptThumb: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    backgroundColor: theme.surfaceAlt,
  },
  receiptRemoveBtn: {
    marginTop: 10,
    alignSelf: 'flex-start',
  },
  receiptRemoveText: {
    color: theme.error,
    fontFamily: 'Inter-SemiBold',
    fontSize: 13,
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: {
    width: '100%',
    height: '80%',
  },
  viewerClose: {
    position: 'absolute',
    top: 56,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
});
