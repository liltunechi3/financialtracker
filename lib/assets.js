// Aset: kekayaan bersih = tabungan & investasi (nilai sekarang) + uang tunai dan saldo rekening - sisa pokok utang.

export function netWorth({ savings = 0, debt = 0, cash = 0 }) {
  const assets = savings + cash;
  return { assets, debt, net: assets - debt, savings, cash };
}

// Rata-rata pengeluaran bulanan dari bulan-bulan yang punya pengeluaran (maksimal 3 terakhir).
// skipCurrent: bulan terakhir di daftar (bulan berjalan, belum penuh) dilewati selama masih ada bulan penuh
// yang berisi pengeluaran, supaya rata-ratanya tidak terlalu kecil di awal bulan.
export function avgMonthlyExpense(months, { skipCurrent = false } = {}) {
  const pool = skipCurrent && months.slice(0, -1).some((m) => m.expense > 0) ? months.slice(0, -1) : months;
  const used = pool.filter((m) => m.expense > 0).slice(-3);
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

// Ringkasan kekayaan untuk halaman Aset dan dashboard.
// items: [{ kind, value }] tabungan dan investasi; cash: total saldo sumber; months: hasil summarize().months.
export function wealthSummary({ items, debt = 0, cash = 0, months = [] }) {
  const savings = items.reduce((a, i) => a + i.value, 0);
  const emergencyItems = items.filter((i) => i.kind === "dana_darurat");
  const emergency = emergencyItems.reduce((a, i) => a + i.value, 0);
  const avg = avgMonthlyExpense(months, { skipCurrent: true });
  return {
    ...netWorth({ savings, debt, cash }),
    hasEmergency: emergencyItems.length > 0,
    emergency,
    avg,
    runway: runwayMonths(emergency, avg),
    runwayWithCash: runwayMonths(emergency + Math.max(0, cash), avg),
  };
}
