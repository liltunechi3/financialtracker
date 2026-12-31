import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { payInstallment, unpayInstallment, deleteLoan } from "@/lib/actions";
import Icon from "@/components/Icon";
import { rupiah, daysUntil } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function LoanDetail({ params }) {
  const supabase = createClient();
  const { data: loan } = await supabase.from("loans").select("*").eq("id", params.id).maybeSingle();
  if (!loan) notFound();
  const { data: rows } = await supabase
    .from("loan_installments").select("*").eq("loan_id", loan.id).order("installment_no");

  const sum = (f, only) => rows.filter(only ?? (() => true)).reduce((s, r) => s + Number(r[f]), 0);
  const unpaid = (r) => !r.paid_on;
  const left = rows.filter(unpaid).length;

  return (
    <>
      <header className="pagehead">
        <div><h1>{loan.name}</h1><p>{loan.lender ? `${loan.lender} · ` : ""}{loan.annual_rate}% {loan.method === "flat" ? "flat" : "anuitas"}</p></div>
        <div className="acts"><Link href="/loans" className="ibtn" aria-label="Kembali"><Icon name="chevL" size={22} /></Link></div>
      </header>

      <section className="hero">
        <span className="k">Sisa cicilan</span>
        <b className="v">{left} <span style={{ fontSize: 20, fontWeight: 600 }}>dari {rows.length} bulan</span></b>
        <div className="bar"><i style={{ width: `${rows.length ? Math.round(((rows.length - left) / rows.length) * 100) : 0}%` }} /></div>
        <div className="two">
          <div><span className="k">Sisa tagihan</span><b>{rupiah(sum("amount", unpaid))}</b></div>
          <div><span className="k">Sisa pokok</span><b>{rupiah(sum("principal_part", unpaid))}</b></div>
        </div>
        <p className="note">Total bunga selama tenor {rupiah(sum("interest_part"))}</p>
      </section>

      <section className="panel flush">
        <div className="panel-head"><h2>Jadwal cicilan</h2></div>
        {rows.map((r) => {
          const d = daysUntil(r.due_date);
          return (
            <div className={`li ${r.paid_on ? "paid" : d < 0 ? "late" : ""}`} key={r.id}>
              <span className="ico no">{r.installment_no}</span>
              <div className="mid">
                <div className="t">{r.due_date}</div>
                <div className="s">Pokok {rupiah(r.principal_part)} · Bunga {rupiah(r.interest_part)}</div>
                {!r.paid_on && d < 0 && <div className="s neg">terlambat {-d} hari</div>}
              </div>
              <div className="end">
                <b>{rupiah(r.amount)}</b>
                {r.paid_on ? (
                  <>
                    <span className="pos">Lunas {r.paid_on}</span>
                    <form action={unpayInstallment}><input type="hidden" name="id" value={r.id} /><button className="ghost small">Batal</button></form>
                  </>
                ) : (
                  <form action={payInstallment}><input type="hidden" name="id" value={r.id} /><button className="small">Bayar</button></form>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <form action={deleteLoan}>
        <input type="hidden" name="id" value={loan.id} />
        <button className="danger">Hapus pinjaman ini</button>
      </form>
    </>
  );
}
