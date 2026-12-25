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
