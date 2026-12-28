import { createClient } from "@/lib/supabase/server";
import { addBill } from "@/lib/actions";
import Icon from "@/components/Icon";
import { rupiah, today, CATEGORIES } from "@/lib/format";
import { parseMonth, monthRange, keyOf } from "@/lib/dashboard";
import { billsForMonth } from "@/lib/bills";
import MonthPicker from "@/components/MonthPicker";
import BillsList from "@/components/BillsList";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function Bills({ searchParams }) {
  const supabase = createClient();
  const ref = parseMonth(searchParams?.month);
  const { from } = monthRange(ref);

  const [bills, payments] = await Promise.all([
    supabase.from("recurring_bills").select("id, name, amount, category, due_day, start_month").order("created_at"),
    supabase.from("bill_payments").select("bill_id, month, amount, paid_on").eq("month", from),
  ]);
  const b = billsForMonth(bills.data ?? [], payments.data ?? [], ref, today());
  const pct = b.total > 0 ? Math.round((b.paid / b.total) * 100) : 0;

  return (
    <>
      <header className="pagehead"><div><h1>Tagihan</h1><p>Jatuh tempo tidak ada yang kelewat.</p></div></header>
      <MonthPicker path="/bills" month={ref} />

      <section className="hero">
        <span className="k">Belum dibayar</span>
        <b className="v">{rupiah(b.remaining)}</b>
        <div className="sub">Sudah dibayar {rupiah(b.paid)} dari {rupiah(b.total)}</div>
        {b.total > 0 && <div className="bar"><i style={{ width: `${pct}%` }} /></div>}
      </section>

      <section className="panel flush">
        {b.rows.length === 0 && <div className="empty">Belum ada tagihan rutin untuk bulan ini.</div>}
        <BillsList rows={b.rows} month={ref} manage />
      </section>

      <details className="add" open={b.rows.length === 0}>
        <summary><span className="dash"><Icon name="plus" size={20} /></span>Tambah tagihan rutin</summary>
        <div className="body">
          <form action={addBill} className="form">
            <input name="name" placeholder="Nama (mis. Kos, BPJS, Uang mama)" required />
            <MoneyInput name="amount" decimals={2} placeholder="Jumlah per bulan (Rp)" required />
            <select name="category" defaultValue="Tagihan" aria-label="Kategori">
              {CATEGORIES.expense.map((c) => <option key={c}>{c}</option>)}
            </select>
            <input name="due_day" inputMode="numeric" placeholder="Tanggal jatuh tempo (1-31)" required />
            <label>Mulai bulan <input name="start_month" type="month" defaultValue={keyOf(ref)} /></label>
            <button>Tambah</button>
          </form>
          <p className="muted small">Tagihan muncul tiap bulan mulai bulan yang kamu pilih. Klik Bayar untuk menandai lunas, dan pengeluarannya otomatis tercatat di bulan tagihan itu.</p>
        </div>
      </details>
    </>
  );
}
