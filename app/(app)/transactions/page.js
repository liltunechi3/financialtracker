import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addTransaction, deleteTransaction } from "@/lib/actions";
import { rupiah, today, dayLabel, iconOf, CATEGORIES, extraExpenseCategories, withExtraCategories } from "@/lib/format";
import Icon from "@/components/Icon";
import TxForm from "@/components/TxForm";
import MonthPicker from "@/components/MonthPicker";
import { parseMonth, monthRange, keyOf } from "@/lib/dashboard";
import { payOptions } from "@/lib/payables";

export const dynamic = "force-dynamic";

const FILTERS = [["", "Semua"], ["expense", "Pengeluaran"], ["income", "Pemasukan"], ["saving", "Tabungan"]];

export default async function Transactions({ searchParams }) {
  const type = ["income", "saving"].includes(searchParams?.type) ? searchParams.type : "expense";
  const filter = ["expense", "income", "saving"].includes(searchParams?.f) ? searchParams.f : "";
  const q = String(searchParams?.q ?? "").trim().toLowerCase().slice(0, 60);
  const ref = parseMonth(searchParams?.month);
  const { from, to } = monthRange(ref);
  const mk = keyOf(ref);
  // Form diisi tanggal hari ini bila bulan terpilih bulan berjalan, selain itu tanggal 1 bulan itu.
  const defaultDate = today().startsWith(mk) ? today() : from;
  const supabase = createClient();
  const [{ data }, { data: goals }, { data: sources }, billsQ, paymentsQ, loansQ, instQ, { data: budgetNames }] = await Promise.all([
    supabase.from("transactions").select("*").eq("status", "posted")
      .gte("occurred_on", from).lt("occurred_on", to)
      .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("goals").select("id, name, kind").order("created_at"),
    supabase.from("wallets").select("id, name").order("created_at"),
    supabase.from("recurring_bills").select("id, name, amount, category, due_day, start_month").order("created_at"),
    supabase.from("bill_payments").select("bill_id, month, amount, paid_on").eq("month", from),
    supabase.from("loans").select("id, name").order("created_at"),
    supabase.from("loan_installments").select("id, loan_id, installment_no, due_date, amount, principal_part, paid_on"),
    supabase.from("budgets").select("category"),
  ]);
  const pay = payOptions({
    bills: billsQ.data ?? [], payments: paymentsQ.data ?? [], loans: loansQ.data ?? [], installments: instQ.data ?? [],
    ref, todayIso: today(),
  });
  const sourceName = Object.fromEntries((sources ?? []).map((w) => [w.id, w.name]));

  const rows = (data ?? []).filter((t) =>
    (!filter || t.type === filter) && (!q || `${t.note ?? ""} ${t.category}`.toLowerCase().includes(q)));
  const days = [];
  for (const t of rows) {
    const last = days.at(-1);
    if (last?.date === t.occurred_on) last.items.push(t);
    else days.push({ date: t.occurred_on, items: [t] });
  }
  const net = (items) => items.reduce((a, t) => a + (t.type === "income" ? 1 : -1) * Number(t.amount), 0);
  const chipHref = (f) => `/transactions?month=${mk}${f ? `&f=${f}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <>
      <header className="pagehead"><div><h1>Transaksi</h1><p>Uangmu lari ke mana aja?</p></div></header>
      <MonthPicker path="/transactions" month={ref} />

      <details className="add" id="tambah" open>
        <summary><span className="dash"><Icon name="plus" size={20} /></span>Catat transaksi</summary>
        <div className="body">
          <TxForm
            action={addTransaction} goals={goals ?? []} sources={sources ?? []} defaultType={type} defaultDate={defaultDate}
            categories={withExtraCategories(CATEGORIES, extraExpenseCategories([...(budgetNames ?? []).map((b) => b.category), ...(data ?? []).filter((t) => t.type === "expense").map((t) => t.category)]))} bills={pay.bills} installments={pay.installments} monthValue={from}
          />
        </div>
      </details>

      <form method="get" className="search">
        <input type="hidden" name="month" value={mk} />
        {filter && <input type="hidden" name="f" value={filter} />}
        <Icon name="search" size={20} />
        <input name="q" defaultValue={q} placeholder="Cari catatan atau kategori…" aria-label="Cari" />
      </form>
      <div className="fchips">
        {FILTERS.map(([f, label]) => <Link key={label} href={chipHref(f)} className={`fchip${filter === f ? " on" : ""}`}>{label}</Link>)}
      </div>

      {days.length === 0 && <section className="panel"><div className="empty">{q || filter ? "Tidak ada transaksi yang cocok." : "Belum ada transaksi di bulan ini."}</div></section>}
      {days.map((d) => {
        const n = net(d.items);
        return (
          <section className="panel flush" key={d.date}>
            <div className="dayhead"><span>{dayLabel(d.date)}</span><b>{n < 0 ? "−" : n > 0 ? "+" : ""}{rupiah(Math.abs(n))}</b></div>
            {d.items.map((t) => (
              <div className="li" key={t.id}>
                <span className="ico"><Icon name={iconOf(t.category)} size={20} /></span>
                <div className="mid"><div className="t">{t.note || t.category}</div><div className="s">{t.category}{t.wallet_id && sourceName[t.wallet_id] ? ` · ${sourceName[t.wallet_id]}` : ""}</div></div>
                <div className="end"><b className={t.type === "income" ? "pos" : ""}>{t.type === "income" ? "+" : "−"}{rupiah(t.amount)}</b></div>
                <form action={deleteTransaction}><input type="hidden" name="id" value={t.id} /><button className="tbtn" aria-label="Hapus transaksi"><Icon name="trash" size={18} /></button></form>
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}
