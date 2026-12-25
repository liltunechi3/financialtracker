import { keyOf } from "./dashboard.js";

const pad = (n) => String(n).padStart(2, "0");

// Tanggal jatuh tempo di suatu bulan; tanggal 31 di bulan 30 hari (atau Februari) jatuh ke hari terakhir bulan itu.
export function dueDateIn(year, month0, dueDay) {
  const last = new Date(year, month0 + 1, 0).getDate();
  return `${year}-${pad(month0 + 1)}-${pad(Math.min(dueDay, last))}`;
}

const daysBetween = (fromIso, toIso) =>
  Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86400000);

// Tanggal transaksi saat tagihan dibayar: hari ini bila bulannya bulan berjalan, selain itu tanggal jatuh tempo bulan itu.
// Dengan begitu bayar di muka (atau telat) tetap masuk ke bulan tagihannya.
export function paymentDate(ref, dueDay, todayIso) {
  return todayIso.startsWith(keyOf(ref)) ? todayIso : dueDateIn(ref.getFullYear(), ref.getMonth(), Number(dueDay));
}

// Status tagihan rutin untuk satu bulan. ref = tanggal 1 bulan terpilih, todayIso = "YYYY-MM-DD".
export function billsForMonth(bills, payments, ref, todayIso) {
  const key = keyOf(ref);
  const paidBy = new Map(
    payments.filter((p) => String(p.month).slice(0, 7) === key).map((p) => [p.bill_id, p])
  );

  const rows = bills
    .filter((b) => String(b.start_month).slice(0, 7) <= key)
    .map((b) => {
      const dueDate = dueDateIn(ref.getFullYear(), ref.getMonth(), Number(b.due_day));
      const pay = paidBy.get(b.id);
      const days = daysBetween(todayIso, dueDate);
      return {
        id: b.id,
        name: b.name,
        category: b.category,
        amount: Number(pay ? pay.amount : b.amount),
        dueDay: Number(b.due_day),
        dueDate,
        days,
        status: pay ? "paid" : days < 0 ? "late" : days <= 3 ? "soon" : "upcoming",
        paidOn: pay?.paid_on ?? null,
      };
    })
    .sort((a, b) => (a.status === "paid") - (b.status === "paid") || a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));

  const total = rows.reduce((s, r) => s + r.amount, 0);
  const paid = rows.filter((r) => r.status === "paid").reduce((s, r) => s + r.amount, 0);
  return { rows, total, paid, remaining: total - paid, unpaidCount: rows.filter((r) => r.status !== "paid").length };
}
