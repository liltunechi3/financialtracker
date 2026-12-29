import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createLoan } from "@/lib/actions";
import Icon from "@/components/Icon";
import { rupiah, today, daysUntil } from "@/lib/format";
import { loanStats, LOAN_PROBLEMS } from "@/lib/loans";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function Loans({ searchParams }) {
  const supabase = createClient();
  const [loans, inst] = await Promise.all([
    supabase.from("loans").select("*").order("created_at"),
    supabase.from("loan_installments").select("id, loan_id, installment_no, due_date, amount, principal_part, paid_on"),
  ]);
  const { items, totals } = loanStats(loans.data ?? [], inst.data ?? []);

  return (
    <>
      <header className="pagehead"><div><h1>Cicilan</h1><p>Sisa bulan dan jadwal bayar.</p></div></header>
      {LOAN_PROBLEMS[searchParams?.error] && <p className="err" role="alert" style={{ margin: "0 0 14px", fontWeight: 600 }}>{LOAN_PROBLEMS[searchParams.error]}</p>}

      <section className="hero">
        <span className="k">Tagihan bulan ini</span>
        <b className="v">{rupiah(totals.monthly)}</b>
        <div className="sub">dari {totals.activeCount} cicilan aktif</div>
        <div className="two">
          <div><span className="k">Sisa tagihan</span><b>{rupiah(totals.remainingAmount)}</b></div>
          <div><span className="k">Sisa pokok</span><b>{rupiah(totals.remainingPrincipal)}</b></div>
        </div>
      </section>

      <section className="panel flush">
        {items.length === 0 && <div className="empty">Belum ada pinjaman.</div>}
        {items.map((s) => {
          const l = s.loan;
          const done = s.remainingCount === 0;
          const d = s.next ? daysUntil(s.next.due_date) : null;
          return (
            <Link key={l.id} href={`/loans/${l.id}`} className="li">
              <span className="ico"><Icon name="bank" size={20} /></span>
              <div className="mid">
                <div className="t">{l.name}{l.lender ? ` · ${l.lender}` : ""}</div>
                <div className="s">{done ? "Lunas" : `sisa ${s.remainingCount} bulan dari ${s.total} · ${l.annual_rate}% ${l.method === "flat" ? "flat" : "anuitas"}`}</div>
                <div className="bar"><i style={{ width: `${s.total ? Math.round((s.paid / s.total) * 100) : 0}%` }} /></div>
                {!done && (
                  <div className={`s ${d < 0 ? "neg" : d <= 3 ? "warn" : ""}`}>
                    berikutnya {rupiah(s.next.amount)} · {d < 0 ? `terlambat ${-d} hari` : d === 0 ? "hari ini" : `${d} hari lagi`}
                  </div>
                )}
              </div>
              <div className="end"><b>{rupiah(s.remainingAmount)}</b><span>sisa tagihan</span></div>
              <span className="chev"><Icon name="chevR" size={18} /></span>
            </Link>
          );
        })}
      </section>

      <details className="add" open={items.length === 0 || Boolean(LOAN_PROBLEMS[searchParams?.error])}>
        <summary><span className="dash"><Icon name="plus" size={20} /></span>Tambah pinjaman</summary>
        <div className="body">
          <form action={createLoan} className="form">
            <input name="name" placeholder="Nama (mis. KPR, Motor, Paylater)" required />
            <input name="lender" placeholder="Pemberi pinjaman (opsional)" />
            <MoneyInput name="principal" placeholder="Pokok pinjaman (Rp)" required />
            <MoneyInput name="annual_rate" decimals={3} placeholder="Bunga per tahun (%)" required />
            <input name="tenor_months" inputMode="numeric" placeholder="Tenor (bulan)" required />
            <select name="method" defaultValue="annuity" aria-label="Metode bunga">
              <option value="annuity">Anuitas (bunga menurun)</option>
              <option value="flat">Flat</option>
            </select>
            <label>Tanggal cair <input name="start_date" type="date" defaultValue={today()} /></label>
            <input name="due_day" inputMode="numeric" placeholder="Tanggal jatuh tempo (1-31)" required />
            <button>Buat jadwal cicilan</button>
          </form>
        </div>
      </details>
    </>
  );
}
