import { billsForMonth } from "./bills.js";
import { loanStats } from "./loans.js";

// Pilihan untuk form Catat transaksi jenis Tagihan dan Cicilan, diambil dari data yang sudah diisi di halaman
// Tagihan dan Cicilan. Tagihan: yang belum dibayar di bulan terpilih. Cicilan: angsuran berikutnya tiap pinjaman berjalan.
export function payOptions({ bills, payments, loans, installments, ref, todayIso }) {
  const billOptions = billsForMonth(bills, payments, ref, todayIso).rows
    .filter((r) => r.status !== "paid")
    .map((r) => ({ id: r.id, name: r.name, category: r.category, amount: r.amount, dueDay: r.dueDay, dueDate: r.dueDate }));
  const installmentOptions = loanStats(loans, installments).items
    .filter((s) => s.next)
    .map((s) => ({
      id: s.next.id, name: s.loan.name, number: Number(s.next.installment_no), total: s.total,
      amount: Number(s.next.amount), dueDate: s.next.due_date,
    }));
  return { bills: billOptions, installments: installmentOptions };
}
