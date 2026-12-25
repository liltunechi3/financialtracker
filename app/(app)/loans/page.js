import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createLoan } from "@/lib/actions";
import { rupiah, today, daysUntil } from "@/lib/format";
import { loanStats } from "@/lib/loans";

export const dynamic = "force-dynamic";

export default async function Loans() {
  const supabase = createClient();
  const [loans, inst] = await Promise.all([
    supabase.from("loans").select("*").order("created_at"),
    supabase.from("loan_installments").select("id, loan_id, installment_no, due_date, amount, principal_part, paid_on"),
  ]);
  const { items, totals } = loanStats(loans.data ?? [], inst.data ?? []);

  return (
    <>
      <h1>Cicilan & pinjaman</h1>

      <section className="cards">
        <div className="card"><span>Tagihan bulan ini</span><b>{rupiah(totals.monthly)}</b></div>
        <div className="card"><span>Total sisa tagihan</span><b>{rupiah(totals.remainingAmount)}</b></div>
        <div className="card"><span>Sisa pokok utang</span><b>{rupiah(totals.remainingPrincipal)}</b></div>
      </section>

      <form action={createLoan} className="panel form">
        <input name="name" placeholder="Nama (mis. KPR, Motor, Paylater)" required />
        <input name="lender" placeholder="Pemberi pinjaman (opsional)" />
        <input name="principal" inputMode="numeric" placeholder="Pokok pinjaman (Rp)" required />
        <input name="annual_rate" inputMode="decimal" placeholder="Bunga per tahun (%)" required />
        <input name="tenor_months" inputMode="numeric" placeholder="Tenor (bulan)" required />
        <select name="method" defaultValue="annuity">
          <option value="annuity">Anuitas (bunga menurun)</option>
          <option value="flat">Flat</option>
        </select>
        <label>Tanggal cair <input name="start_date" type="date" defaultValue={today()} /></label>
        <input name="due_day" inputMode="numeric" placeholder="Tanggal jatuh tempo (1-31)" required />
        <button>Buat jadwal cicilan</button>
      </form>

      <section className="panel">
        {items.length === 0 && <p className="muted">Belum ada pinjaman.</p>}
        {items.map((s) => {
          const l = s.loan;
          const done = s.remainingCount === 0;
          const d = s.next ? daysUntil(s.next.due_date) : null;
          return (
            <Link key={l.id} href={`/loans/${l.id}`} className="row linkrow">
              <div>
                <b>{l.name}</b>{l.lender ? ` · ${l.lender}` : ""}
                <div className="muted">
                  {done ? "Lunas" : <>sisa <b>{s.remainingCount} bulan</b> dari {s.total} · {l.annual_rate}% {l.method === "flat" ? "flat" : "anuitas"}</>}
                </div>
                {!done && (
                  <div className={d < 0 ? "neg small" : d <= 3 ? "warn small" : "muted small"}>
                    cicilan berikutnya {rupiah(s.next.amount)} · {d < 0 ? `terlambat ${-d} hari` : d === 0 ? "hari ini" : `${d} hari lagi`}
                  </div>
                )}
              </div>
              <div className="right"><b>{rupiah(s.remainingAmount)}</b><span className="muted">sisa tagihan</span></div>
            </Link>
          );
        })}
      </section>
    </>
  );
}
