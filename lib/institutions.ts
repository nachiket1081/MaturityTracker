export interface InstitutionEntry {
  name: string;
  group: 'Public Sector Bank' | 'Private Bank' | 'Small Finance Bank' | 'Foreign Bank' | 'Post Office' | 'NBFC / Other';
}

export const INSTITUTIONS: InstitutionEntry[] = [
  // Public Sector Banks
  { name: 'State Bank of India (SBI)', group: 'Public Sector Bank' },
  { name: 'Punjab National Bank (PNB)', group: 'Public Sector Bank' },
  { name: 'Bank of Baroda', group: 'Public Sector Bank' },
  { name: 'Canara Bank', group: 'Public Sector Bank' },
  { name: 'Union Bank of India', group: 'Public Sector Bank' },
  { name: 'Indian Bank', group: 'Public Sector Bank' },
  { name: 'Bank of India', group: 'Public Sector Bank' },
  { name: 'Central Bank of India', group: 'Public Sector Bank' },
  { name: 'IDBI Bank', group: 'Public Sector Bank' },
  { name: 'Punjab & Sind Bank', group: 'Public Sector Bank' },
  { name: 'UCO Bank', group: 'Public Sector Bank' },
  { name: 'Indian Overseas Bank', group: 'Public Sector Bank' },
  { name: 'Bank of Maharashtra', group: 'Public Sector Bank' },

  // Private Banks
  { name: 'HDFC Bank', group: 'Private Bank' },
  { name: 'ICICI Bank', group: 'Private Bank' },
  { name: 'Axis Bank', group: 'Private Bank' },
  { name: 'Kotak Mahindra Bank', group: 'Private Bank' },
  { name: 'Yes Bank', group: 'Private Bank' },
  { name: 'IndusInd Bank', group: 'Private Bank' },
  { name: 'Federal Bank', group: 'Private Bank' },
  { name: 'IDFC FIRST Bank', group: 'Private Bank' },
  { name: 'RBL Bank', group: 'Private Bank' },
  { name: 'South Indian Bank', group: 'Private Bank' },
  { name: 'Karnataka Bank', group: 'Private Bank' },
  { name: 'City Union Bank', group: 'Private Bank' },
  { name: 'DCB Bank', group: 'Private Bank' },
  { name: 'Bandhan Bank', group: 'Private Bank' },
  { name: 'Karur Vysya Bank', group: 'Private Bank' },
  { name: 'Tamilnad Mercantile Bank', group: 'Private Bank' },
  { name: 'Dhanlaxmi Bank', group: 'Private Bank' },
  { name: 'Nainital Bank', group: 'Private Bank' },
  { name: 'CSB Bank', group: 'Private Bank' },

  // Small Finance Banks
  { name: 'AU Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Equitas Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Ujjivan Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Jana Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'ESAF Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Suryoday Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Utkarsh Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Unity Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'North East Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Capital Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Fincare Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Shivalik Small Finance Bank', group: 'Small Finance Bank' },
  { name: 'Slice Small Finance Bank', group: 'Small Finance Bank' },

  // Foreign Banks operating in India
  { name: 'HSBC India', group: 'Foreign Bank' },
  { name: 'Standard Chartered Bank India', group: 'Foreign Bank' },
  { name: 'DBS Bank India', group: 'Foreign Bank' },
  { name: 'Deutsche Bank India', group: 'Foreign Bank' },
  { name: 'Citibank India', group: 'Foreign Bank' },

  // Post Office
  { name: 'India Post Office', group: 'Post Office' },

  // NBFC / Other (commonly used for corporate FDs / bonds)
  { name: 'Bajaj Finance', group: 'NBFC / Other' },
  { name: 'Shriram Finance', group: 'NBFC / Other' },
  { name: 'Mahindra Finance', group: 'NBFC / Other' },
  { name: 'PNB Housing Finance', group: 'NBFC / Other' },
  { name: 'LIC Housing Finance', group: 'NBFC / Other' },
  { name: 'HDFC Ltd. (Corporate Deposits)', group: 'NBFC / Other' },
];

export function searchInstitutions(query: string): InstitutionEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return INSTITUTIONS;
  return INSTITUTIONS.filter((i) => i.name.toLowerCase().includes(q));
}
