// Batas isian pinjaman. Bunga disimpan di kolom numeric(6,3), jadi paling besar 999,999 persen; di atas itu
// database menolak dan halaman error.
export const LOAN_LIMITS = { maxRate: 999.999, maxTenor: 600, maxPrincipal: 1e13 };

export const LOAN_PROBLEMS = {
  pokok: "Pokok pinjaman harus lebih dari 0 dan masuk akal.",
  bunga: "Bunga per tahun harus antara 0 dan 999,999 persen. Isi dalam persen, mis. 12 atau 8,5.",
  tenor: "Tenor harus antara 1 dan 600 bulan.",
};

// Kode masalah pertama pada isian pinjaman, atau null bila semuanya wajar.
export function loanProblem({ principal, annual_rate, tenor_months }) {
  if (!(principal > 0) || principal > LOAN_LIMITS.maxPrincipal) return "pokok";
  if (!Number.isFinite(annual_rate) || annual_rate < 0 || annual_rate > LOAN_LIMITS.maxRate) return "bunga";
  if (!Number.isInteger(tenor_months) || tenor_months < 1 || tenor_months > LOAN_LIMITS.maxTenor) return "tenor";
  return null;
}

// Tanggal transaksi saat cicilan dibayar: hari ini bila bulan jatuh temponya bulan berjalan, selain itu tanggal jatuh tempo.
// Dengan begitu bayar di muka (atau telat) tetap masuk ke bulan cicilannya, sama seperti tagihan rutin.
export function installmentPaymentDate(dueDate, todayIso) {
  const due = String(dueDate).slice(0, 10);
  return due.slice(0, 7) === todayIso.slice(0, 7) ? todayIso : due;
}

// Ringkasan per pinjaman dari baris jadwal cicilan (loan_installments).
export function loanStats(loans, installments) {
  const byId = new Map(loans.map((l) => [l.id, {
    loan: l, total: 0, paid: 0, remainingCount: 0, remainingAmount: 0, remainingPrincipal: 0, next: null,
  }]));

  const sorted = [...installments].sort((a, b) => a.installment_no - b.installment_no);
  for (const i of sorted) {
    const s = byId.get(i.loan_id);
    if (!s) continue;
    s.total++;
    if (i.paid_on) { s.paid++; continue; }
    s.remainingCount++;
    s.remainingAmount += Number(i.amount);
    s.remainingPrincipal += Number(i.principal_part);
    s.next ??= i; // cicilan belum lunas dengan nomor terkecil
  }

  const items = [...byId.values()];
  const active = items.filter((s) => s.remainingCount > 0);
  return {
    items,
    totals: {
      monthly: active.reduce((a, s) => a + Number(s.next.amount), 0),
      remainingAmount: active.reduce((a, s) => a + s.remainingAmount, 0),
      remainingPrincipal: active.reduce((a, s) => a + s.remainingPrincipal, 0),
      activeCount: active.length,
    },
  };
}
