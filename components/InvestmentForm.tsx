import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { theme } from '@/lib/theme';
import { Input } from './Field';
import { Investment, InvestmentCategory, Compounding } from '@/lib/supabase';
import { addMonths, CATEGORIES, categoryMeta, formatCurrency, formatDate, maturityAmount, totalInvested } from '@/lib/finance';
import { ChevronDown, Check } from 'lucide-react-native';

export interface FormValues {
  category: InvestmentCategory;
  type: string;
  institution: string;
  principal: string;
  interest_rate: string;
  term_months: string;
  start_date: string;
  compounding: Compounding;
  notes: string;
}

export function toFormValues(inv?: Investment): FormValues {
  if (!inv) {
    return {
      category: 'FD',
      type: 'FD',
      institution: '',
      principal: '',
      interest_rate: '',
      term_months: '',
      start_date: new Date().toISOString().slice(0, 10),
      compounding: 'yearly',
      notes: '',
    };
  }
  return {
    category: inv.category,
    type: inv.type,
    institution: inv.institution,
    principal: String(inv.principal),
    interest_rate: String(inv.interest_rate),
    term_months: String(inv.term_months),
    start_date: inv.start_date,
    compounding: inv.compounding,
    notes: inv.notes ?? '',
  };
}

interface Props {
  initial?: Investment;
  onSubmit: (values: FormValues) => Promise<void>;
  submitLabel: string;
}

const GROUPS: Array<'Bank' | 'Post Office' | 'Government' | 'Other'> = ['Bank', 'Post Office', 'Government', 'Other'];

export function InvestmentForm({ initial, onSubmit, submitLabel }: Props) {
  const [values, setValues] = useState<FormValues>(() => toFormValues(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    setValues(toFormValues(initial));
    setErrors({});
    setSubmitError(null);
  }, [initial]);

  const meta = useMemo(() => categoryMeta(values.category), [values.category]);

  const preview = useMemo(() => {
    const principal = parseFloat(values.principal);
    const rate = parseFloat(values.interest_rate);
    const term = parseInt(values.term_months, 10);
    if (!isFinite(principal) || !isFinite(rate) || !isFinite(term) || term <= 0) {
      return null;
    }
    const maturityDate = addMonths(values.start_date, term);
    const maturity = maturityAmount({
      category: values.category,
      principal,
      interest_rate: rate,
      term_months: term,
      compounding: values.compounding,
    });
    const invested = totalInvested({ category: values.category, principal, term_months: term });
    return { maturityDate, maturity, invested, gain: maturity - invested };
  }, [values]);

  const set = <K extends keyof FormValues>(k: K, v: FormValues[K]) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    setErrors((prev) => ({ ...prev, [k]: '' }));
  };

  const pickCategory = (cat: InvestmentCategory) => {
    const m = categoryMeta(cat);
    setValues((prev) => ({
      ...prev,
      category: cat,
      type: cat,
      interest_rate: prev.interest_rate || String(m.defaultRate),
      term_months: prev.term_months || String(m.defaultTermMonths),
    }));
    setPickerOpen(false);
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!values.institution.trim()) e.institution = 'Institution is required';
    const p = parseFloat(values.principal);
    if (!isFinite(p) || p <= 0) e.principal = 'Enter a valid amount';
    const r = parseFloat(values.interest_rate);
    if (!isFinite(r) || r < 0) e.interest_rate = 'Enter a valid rate';
    const t = parseInt(values.term_months, 10);
    if (!isFinite(t) || t <= 0) e.term_months = 'Enter months';
    if (!values.start_date) e.start_date = 'Start date required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    if (!validate()) return;
    setSubmitting(true);
    try {
      await onSubmit(values);
      setValues(toFormValues(initial));
      setErrors({});
    } catch (err: any) {
      setSubmitError(err?.message ?? 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View>
      <Text style={styles.label}>Investment Type</Text>
      <Pressable style={styles.categoryPicker} onPress={() => setPickerOpen(true)}>
        <View style={[styles.categoryDot, { backgroundColor: meta.color }]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.categoryLabel}>{meta.label}</Text>
          <Text style={styles.categorySub}>{meta.description}</Text>
        </View>
        <ChevronDown color={theme.textMuted} size={18} />
      </Pressable>

      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setPickerOpen(false)}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Select investment type</Text>
            <ScrollView style={{ maxHeight: 420 }}>
              {GROUPS.map((group) => {
                const items = CATEGORIES.filter((c) => c.group === group);
                if (items.length === 0) return null;
                return (
                  <View key={group}>
                    <Text style={styles.groupLabel}>{group}</Text>
                    {items.map((c) => (
                      <Pressable key={c.key} style={styles.pickerItem} onPress={() => pickCategory(c.key)}>
                        <View style={[styles.categoryDot, { backgroundColor: c.color }]} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.pickerItemLabel}>{c.label}</Text>
                          <Text style={styles.pickerItemSub}>{c.description}</Text>
                        </View>
                        {values.category === c.key ? <Check color={theme.primaryLight} size={18} /> : null}
                      </Pressable>
                    ))}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <Input
        label="Institution / Bank"
        value={values.institution}
        error={errors.institution}
        placeholder="e.g. HDFC Bank / Post Office"
        onChangeText={(v) => set('institution', v)}
      />

      <Input
        label={meta.principalLabel}
        value={values.principal}
        error={errors.principal}
        keyboardType="numeric"
        prefix="₹"
        placeholder="0"
        onChangeText={(v) => set('principal', v)}
      />

      <View style={styles.row}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Input
            label="Interest Rate"
            value={values.interest_rate}
            error={errors.interest_rate}
            keyboardType="numeric"
            prefix="%"
            placeholder={String(meta.defaultRate)}
            onChangeText={(v) => set('interest_rate', v)}
          />
        </View>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Input
            label="Term (months)"
            value={values.term_months}
            error={errors.term_months}
            keyboardType="numeric"
            placeholder={String(meta.defaultTermMonths)}
            onChangeText={(v) => set('term_months', v)}
          />
        </View>
      </View>

      {(['FD', 'BOND', 'OTHER'].includes(values.category)) ? (
        <View>
          <Text style={styles.label}>Compounding</Text>
          <View style={styles.compoundingRow}>
            {(['yearly', 'quarterly', 'monthly', 'none'] as Compounding[]).map((c) => (
              <Pressable
                key={c}
                style={[styles.compBtn, values.compounding === c && styles.compBtnActive]}
                onPress={() => set('compounding', c)}>
                <Text style={[styles.compBtnText, values.compounding === c && styles.compBtnTextActive]}>
                  {c === 'yearly' ? 'Yearly' : c === 'quarterly' ? 'Quarterly' : c === 'monthly' ? 'Monthly' : 'Simple'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <Input
        label="Start Date"
        value={values.start_date}
        error={errors.start_date}
        placeholder="YYYY-MM-DD"
        onChangeText={(v) => set('start_date', v)}
      />

      <Input
        label="Notes (optional)"
        value={values.notes}
        placeholder="Any reference or note"
        multiline
        numberOfLines={2}
        onChangeText={(v) => set('notes', v)}
      />

      {preview ? (
        <View style={styles.previewCard}>
          <Text style={styles.previewTitle}>Projected Maturity</Text>
          <View style={styles.previewRow}>
            <Text style={styles.previewLabel}>Maturity Date</Text>
            <Text style={styles.previewValue}>{formatDate(preview.maturityDate)}</Text>
          </View>
          <View style={styles.previewRow}>
            <Text style={styles.previewLabel}>Total Invested</Text>
            <Text style={styles.previewValue}>{formatCurrency(preview.invested)}</Text>
          </View>
          <View style={styles.previewRow}>
            <Text style={styles.previewLabel}>Maturity Value</Text>
            <Text style={[styles.previewValue, { color: theme.accent }]}>{formatCurrency(preview.maturity)}</Text>
          </View>
          <View style={styles.previewRow}>
            <Text style={styles.previewLabel}>Estimated Gain</Text>
            <Text style={[styles.previewValue, { color: theme.accent }]}>{formatCurrency(preview.gain)}</Text>
          </View>
        </View>
      ) : null}

      {submitError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{submitError}</Text>
        </View>
      ) : null}

      <Pressable style={[styles.submitBtn, submitting && styles.submitBtnDisabled]} onPress={handleSubmit} disabled={submitting}>
        <Text style={styles.submitText}>{submitting ? 'Saving…' : submitLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 12,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  categoryPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.border,
    marginBottom: 14,
  },
  categoryDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  categoryLabel: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 15,
  },
  categorySub: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: theme.bg,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 32,
    borderWidth: 1,
    borderColor: theme.border,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.border,
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 18,
    marginBottom: 12,
  },
  groupLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 6,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomColor: theme.border,
    borderBottomWidth: 1,
  },
  pickerItemLabel: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 14,
  },
  pickerItemSub: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 12,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
  },
  compoundingRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  compBtn: {
    flex: 1,
    backgroundColor: theme.surface,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.border,
  },
  compBtnActive: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  compBtnText: {
    color: theme.textMuted,
    fontFamily: 'Inter-Bold',
    fontSize: 12,
  },
  compBtnTextActive: {
    color: theme.text,
  },
  previewCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.border,
    marginTop: 8,
    marginBottom: 16,
  },
  previewTitle: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 14,
    marginBottom: 10,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  previewLabel: {
    color: theme.textMuted,
    fontFamily: 'Inter-Regular',
    fontSize: 13,
  },
  previewValue: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 13,
  },
  errorBox: {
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
  submitBtn: {
    backgroundColor: theme.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 24,
    shadowColor: theme.primary,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitText: {
    color: theme.text,
    fontFamily: 'Inter-Bold',
    fontSize: 16,
  },
});
