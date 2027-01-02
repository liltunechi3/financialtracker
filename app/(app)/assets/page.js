import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import { SegBar } from "@/components/charts";
import { rupiah, today, kindOf } from "@/lib/format";
import { summarize, savingValue, monthRange, parseMonth } from "@/lib/dashboard";
import { loanStats } from "@/lib/loans";
import { wealthSummary, assetShares } from "@/lib/assets";
import { unassignedFlow } from "@/lib/unassigned";

export const dynamic = "force-dynamic";

export default async function Assets() {
  const supabase = createClient();
  const ref = parseMonth(today().slice(0, 7));
  const { to } = monthRange(ref);
  const from4 = new Date(ref.getFullYear(), ref.getMonth() - 3, 1);
  const fromIso = `${from4.getFullYear()}-${String(from4.getMonth() + 1).padStart(2, "0")}-01`;

  const [goals, loans, inst, tx, srcBal, loose] = await Promise.all([
    supabase.from("goals").select("id, name, kind, saved_amount, current_value").order("created_at"),
    supabase.from("loans").select("id, name"),
    supabase.from("loan_installments").select("id, loan_id, installment_no, due_date, amount, principal_part, paid_on"),
    supabase.from("transactions").select("type, amount, category, occurred_on").eq("status", "posted").gte("occurred_on", fromIso).lt("occurred_on", to),
    supabase.from("wallet_balances").select("balance"),
    unassignedFlow(supabase),
  ]);
  const goalRows = goals.data ?? [];
  const items = goalRows.map((g) => ({ label: kindOf(g.kind).label, kind: g.kind, value: Number(savingValue(g)) }));
  const debt = loanStats(loans.data ?? [], inst.data ?? []).totals.remainingPrincipal;
  const cash = (srcBal.data ?? []).reduce((a, b) => a + Number(b.balance || 0), 0) + loose;
  const w = wealthSummary({ items, debt, cash, months: summarize(tx.data ?? [], ref).months });
  const shares = assetShares([...items, { label: "Uang tunai & rekening", kind: "cash", value: cash }]);
  const emergencyGoals = items.filter((i) => i.kind === "dana_darurat");
  const emergency = w.emergency;
  const avg = w.avg;
  const runway = w.runway;
  const runPct = runway === null ? 0 : Math.min(100, Math.round((runway / 6) * 100));

  return (
    <>
      <header className="pagehead"><div><h1>Aset</h1><p>Kekayaan bersihmu.</p></div></header>

      <section className="hero">
        <span className="k">Kekayaan bersih</span>
        <b className="v">{w.net < 0 ? "−" : ""}{rupiah(Math.abs(w.net))}</b>
        <div className="sub">tabungan, investasi, dan saldo sumber dikurangi sisa pokok utang</div>
        <div className="two">
          <div><span className="k">Total aset</span><b>{rupiah(w.assets)}</b></div>
          <div><span className="k">Sisa pokok utang</span><b>{rupiah(w.debt)}</b></div>
        </div>
      </section>

      <section className="panel flush">
        <div className="panel-head"><h2>Komposisi</h2><Link href="/goals">Kelola</Link></div>
        {shares.length > 0 && <div className="ins"><SegBar items={shares} /></div>}
        {shares.length === 0 && <div className="empty">Belum ada tabungan atau investasi.</div>}
        {shares.map((s) => {
          const kind = s.label === "Uang tunai & rekening" ? "cash" : items.find((i) => i.label === s.label)?.kind;
          return (
            <Link key={s.label} href={kind === "cash" ? "/sources" : kind === "dana_darurat" ? "/goals" : "/investments"} className="li">
              <span className="ico"><Icon name={kind === "cash" ? "wallet" : kindOf(kind).icon} size={20} /></span>
              <div className="mid"><div className="t">{s.label}</div><div className="s">{s.share}% dari total aset</div></div>
              <div className="end"><b>{rupiah(s.value)}</b></div><span className="chev"><Icon name="chevR" size={18} /></span>
            </Link>
          );
        })}
        <Link href="/loans" className="li">
          <span className="ico"><Icon name="bank" size={20} /></span>
          <div className="mid"><div className="t">Utang & cicilan</div><div className="s">sisa pokok</div></div>
          <div className="end"><b className={debt > 0 ? "neg" : ""}>{debt > 0 ? "−" : ""}{rupiah(debt)}</b></div><span className="chev"><Icon name="chevR" size={18} /></span>
        </Link>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Dana darurat</h2></div>
        {emergencyGoals.length === 0 ? (
          <p className="muted">Belum ada item Dana darurat. Tambahkan di menu <Link href="/goals"><b>Tabungan</b></Link> dengan jenis Dana darurat.</p>
        ) : runway === null ? (
          <p className="muted">Dana darurat {rupiah(emergency)}. Catat transaksi dulu supaya bisa dihitung setara berapa bulan.</p>
        ) : (
          <>
            <b className="big" style={{ fontSize: 30, letterSpacing: "-.04em" }}>{String(runway).replace(".", ",")} bulan</b>
            <p className="muted">Dana darurat {rupiah(emergency)} setara {String(runway).replace(".", ",")} bulan pengeluaran (rata-rata {rupiah(avg)} per bulan).</p>
            <div className="bar"><i className={runway < 3 ? "near" : ""} style={{ width: `${Math.max(2, runPct)}%` }} /></div>
            {cash > 0 && w.runwayWithCash > runway && (
              <p className="muted small">Dengan saldo sumber ({rupiah(cash)}) ikut dihitung: {String(w.runwayWithCash).replace(".", ",")} bulan.</p>
            )}
            <p className="muted small">Patokan umum 3 sampai 6 bulan.</p>
          </>
        )}
      </section>
    </>
  );
}
