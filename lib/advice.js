import { rupiah } from "./format.js";

// Saran otomatis dari aturan sederhana atas data bulan ini (bukan AI).
// ctx: { usage, s, bills, loans, runway, pending, behind, walletCount }
// Hasil: [{ tone: "bad"|"warn"|"good"|"info", title, text, href }] dengan masalah di atas.
const ORDER = { bad: 0, warn: 1, info: 2, good: 3 };

export function buildAdvice({ usage, s, bills, loans, runway, pending = 0, behind = [], walletCount = 0 }) {
  const out = [];
  const push = (tone, title, text, href) => out.push({ tone, title, text, href });

  for (const r of usage.rows) {
    if (r.pct > 100) push("bad", `Budget ${r.category} jebol`, `Terpakai ${rupiah(r.spent)} dari ${rupiah(r.limit)}, melebihi ${rupiah(-r.remaining)}.`, "/budgets");
    else if (r.pct >= 90) push("warn", `Budget ${r.category} hampir habis`, `Tinggal ${rupiah(r.remaining)} dari ${rupiah(r.limit)}.`, "/budgets");
  }
  if (usage.rows.length === 0) push("info", "Belum ada budget bulan ini", "Atur batas per kategori supaya kelihatan kapan pengeluaran mulai berlebihan.", "/budgets");

  const late = bills.rows.filter((r) => r.status === "late");
  const soon = bills.rows.filter((r) => r.status === "soon");
  if (late.length) push("bad", `${late.length} tagihan terlambat`, late.map((r) => r.name).join(", ") + ".", "/bills");
  if (soon.length) push("warn", `${soon.length} tagihan jatuh tempo dekat`, soon.map((r) => r.name).join(", ") + " dalam 3 hari.", "/bills");
  const loanSoon = loans.items.filter((l) => l.remainingCount > 0 && l.nextDays !== undefined && l.nextDays <= 3);
  if (loanSoon.length) push(loanSoon.some((l) => l.nextDays < 0) ? "bad" : "warn", "Cicilan segera jatuh tempo", loanSoon.map((l) => l.loan.name).join(", ") + ".", "/loans");

  if (pending > 0) push("info", `${pending} transaksi menunggu tinjauan`, "Dibuat otomatis oleh Automasi; setujui atau tolak supaya masuk hitungan.", "/review");

  if (s.income > 0) {
    if (s.savingsRate < 0) push("bad", "Pengeluaran melebihi pemasukan", `Bulan ini defisit ${rupiah(-s.net)}.`, "/reports");
    else if (s.savingsRate < 10) push("warn", "Rasio menabung rendah", `Baru ${s.savingsRate}% dari pemasukan yang tersisa. Targetkan minimal 20%.`, "/reports");
    else if (s.savingsRate >= 20) push("good", "Rasio menabung sehat", `${s.savingsRate}% dari pemasukan tersisa bulan ini.`, "/reports");
  }
  if (s.expenseChange !== null && s.expenseChange >= 20 && s.expense > 0) {
    push("warn", "Pengeluaran naik tajam", `Naik ${s.expenseChange}% dibanding bulan lalu. Terbesar ke ${s.topCategory?.label ?? "-"}.`, "/reports");
  }

  if (walletCount > 0 && runway !== null) {
    if (runway < 1) push("bad", "Uang likuid hampir habis", `Saldo dompet hanya cukup untuk ${runway} bulan pengeluaran.`, "/wallets");
    else if (runway < 3) push("warn", "Dana darurat tipis", `Saldo dompet cukup untuk ${runway} bulan pengeluaran. Idealnya 3 sampai 6 bulan.`, "/assets");
    else if (runway >= 6) push("good", "Dana darurat aman", `Saldo dompet cukup untuk ${runway} bulan pengeluaran.`, "/assets");
  }
  if (walletCount === 0) push("info", "Belum ada dompet", "Tambahkan dompet supaya saldo, kekayaan bersih, dan dana darurat bisa dihitung.", "/wallets");

  for (const t of behind) push("warn", `Target ${t.name} tertinggal`, `Kurang ${t.text} dari rencana bulan ini.`, "/targets");

  return out.sort((a, b) => ORDER[a.tone] - ORDER[b.tone]);
}
