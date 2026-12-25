import { createClient } from "@/lib/supabase/server";
import { addBill } from "@/lib/actions";
import { rupiah, today, CATEGORIES } from "@/lib/format";
import { parseMonth, monthRange, keyOf } from "@/lib/dashboard";
import { billsForMonth } from "@/lib/bills";
import MonthPicker from "@/components/MonthPicker";
import BillsList from "@/components/BillsList";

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

  return (
    <>
      <h1>Tagihan rutin</h1>
      <MonthPicker path="/bills" month={ref} />

      <section className="cards">
        <div className="card"><span>Total bulan ini</span><b>{rupiah(b.total)}</b></div>
        <div className="card"><span>Sudah dibayar</span><b className="pos">{rupiah(b.paid)}</b></div>
        <div className="card"><span>Belum dibayar</span><b>{rupiah(b.remaining)}</b></div>
      </section>

      <form action={addBill} className="panel form">
        <input name="name" placeholder="Nama (mis. Kos, BPJS, Uang mama)" required />
        <input name="amount" inputMode="numeric" placeholder="Jumlah per bulan (Rp)" required />
        <select name="category" defaultValue="Tagihan" aria-label="Kategori">
          {CATEGORIES.expense.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input name="due_day" inputMode="numeric" placeholder="Tanggal jatuh tempo (1-31)" required />
        <label>Mulai bulan <input name="start_month" type="month" defaultValue={keyOf(ref)} /></label>
        <button>Tambah</button>
      </form>

      <section className="panel">
        {b.rows.length === 0 && <p className="muted">Belum ada tagihan rutin untuk bulan ini.</p>}
        <BillsList rows={b.rows} month={ref} manage />
      </section>
      <p className="muted">Tagihan muncul tiap bulan mulai bulan yang kamu pilih. Klik Bayar untuk menandai lunas, dan pengeluarannya otomatis tercatat di bulan tagihan itu.</p>
    </>
  );
}
