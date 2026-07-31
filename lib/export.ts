import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { Investment } from './supabase';
import { isMatured, maturityAmount, totalInvested } from './finance';

function csvEscape(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function investmentsToCSV(investments: Investment[]): string {
  const headers = [
    'Institution',
    'Type',
    'Category',
    'Principal',
    'Interest Rate (%)',
    'Term (months)',
    'Compounding',
    'Start Date',
    'Maturity Date',
    'Total Invested',
    'Maturity Value',
    'Gain',
    'Status',
    'Notes',
  ];

  const rows = investments.map((inv) => {
    const invested = totalInvested(inv);
    const maturity = inv.maturity_amount ?? maturityAmount(inv);
    const gain = maturity - invested;
    const status = isMatured(inv) ? 'Matured' : 'Active';
    return [
      inv.institution,
      inv.type,
      inv.category,
      inv.principal,
      inv.interest_rate,
      inv.term_months,
      inv.compounding,
      inv.start_date,
      inv.maturity_date,
      invested.toFixed(2),
      maturity.toFixed(2),
      gain.toFixed(2),
      status,
      inv.notes ?? '',
    ].map(csvEscape).join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export async function exportInvestmentsAsCSV(investments: Investment[]): Promise<void> {
  if (investments.length === 0) {
    throw new Error('No investments to export');
  }

  const csv = investmentsToCSV(investments);

  if (Platform.OS === 'web') {
    // Web fallback: trigger a browser download directly, no filesystem/share sheet needed.
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `maturitytrack-export-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }

  const fileName = `maturitytrack-export-${new Date().toISOString().slice(0, 10)}.csv`;
  const fileUri = FileSystem.cacheDirectory + fileName;

  await FileSystem.writeAsStringAsync(fileUri, csv, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device');
  }

  await Sharing.shareAsync(fileUri, {
    mimeType: 'text/csv',
    dialogTitle: 'Export investments',
    UTI: 'public.comma-separated-values-text',
  });
}