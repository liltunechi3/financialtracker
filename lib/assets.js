// Aset: kekayaan bersih = saldo dompet + tabungan & investasi - sisa pokok utang.

export function netWorth({ wallets = 0, savings = 0, debt = 0 }) {
  const assets = wallets + savings;
  return { assets, debt, net: assets - debt, wallets, savings };
}

// Rata-rata pengeluaran bulanan dari bulan-bulan yang punya pengeluaran (maksimal 3 terakhir).
export function avgMonthlyExpense(months) {
  const used = months.filter((m) => m.expense > 0).slice(-3);
  return used.length ? Math.round(used.reduce((a, m) => a + m.expense, 0) / used.length) : 0;
}

// Berapa bulan pengeluaran yang bisa ditutup oleh uang likuid (satu desimal); null bila belum ada data.
export function runwayMonths(liquid, avgExpense) {
  if (!(avgExpense > 0)) return null;
  return Math.round((Math.max(0, liquid) / avgExpense) * 10) / 10;
}

// Porsi tiap komponen aset terhadap total aset, untuk bar bersegmen (utang tidak ikut).
export function assetShares({ wallets, savings }) {
  const total = wallets + savings;
  if (total <= 0) return [];
  return [
    { label: "Dompet", value: wallets, share: Math.round((wallets / total) * 100) },
    { label: "Tabungan & investasi", value: savings, share: Math.round((savings / total) * 100) },
  ];
}
