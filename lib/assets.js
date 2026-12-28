// Aset: kekayaan bersih = tabungan & investasi (nilai sekarang) - sisa pokok utang.

export function netWorth({ savings = 0, debt = 0 }) {
  return { assets: savings, debt, net: savings - debt, savings };
}

// Rata-rata pengeluaran bulanan dari bulan-bulan yang punya pengeluaran (maksimal 3 terakhir).
export function avgMonthlyExpense(months) {
  const used = months.filter((m) => m.expense > 0).slice(-3);
  return used.length ? Math.round(used.reduce((a, m) => a + m.expense, 0) / used.length) : 0;
}

// Berapa bulan pengeluaran yang bisa ditutup oleh dana darurat (satu desimal); null bila belum ada data.
export function runwayMonths(emergency, avgExpense) {
  if (!(avgExpense > 0)) return null;
  return Math.round((Math.max(0, emergency) / avgExpense) * 10) / 10;
}

// Gabungkan nilai per label (mis. per jenis tabungan) menjadi porsi persen, terbesar dulu; nilai <= 0 dibuang.
export function assetShares(items) {
  const by = new Map();
  for (const it of items) if (it.value > 0) by.set(it.label, (by.get(it.label) ?? 0) + it.value);
  const total = [...by.values()].reduce((a, v) => a + v, 0);
  if (total <= 0) return [];
  return [...by.entries()].map(([label, value]) => ({ label, value, share: Math.round((value / total) * 100) }))
    .sort((a, b) => b.value - a.value);
}
