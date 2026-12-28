import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import { SegBar } from "@/components/charts";
import { rupiah, today } from "@/lib/format";
import { summarize, savingsSummary, monthRange, parseMonth } from "@/lib/dashboard";
import { loanStats } from "@/lib/loans";
import { totalBalance, withBalances } from "@/lib/wallets";
import { netWorth, avgMonthlyExpense, runwayMonths, assetShares } from "@/lib/assets";

export const dynamic = "force-dynamic";

export default async function Assets() {
  const supabase = createClient();
  const ref = parseMonth(today().slice(0, 7));
  const { to } = monthRange(ref);
  const from4 = new Date(ref.getFullYear(), ref.getMonth() - 3, 1);
  const fromIso = `${from4.getFullYear()}-${String(from4.getMonth() + 1).padStart(2, "0")}-01`;

  const [wallets, balances, goals, loans, inst, tx] = await Promise.all([
    supabase.from("wallets").select("id, name, kind, opening_balance, is_default"),
    supabase.from("wallet_balances").select("id, balance"),
    supabase.from("goals").select("id, saved_amount, current_value"),
    supabase.from("loans").select("id, name"),
    supabase.from("loan_installments").select("id, loan_id, installment_no, due_date, amount, principal_part, paid_on"),
    supabase.from("transactions").select("type, amount, category, occurred_on").eq("status", "posted").gte("occurred_on", fromIso).lt("occurred_on", to),
  ]);
  const walletRows = withBalances(wallets.data ?? [], balances.data ?? []);
  const walletTotal = totalBalance(walletRows);
  const savings = savingsSummary(goals.data ?? []).value;
  const debt = loanStats(loans.data ?? [], inst.data ?? []).totals.remainingPrincipal;
  const nw = netWorth({ wallets: walletTotal, savings, debt });
  const avg = avgMonthlyExpense(summarize(tx.data ?? [], ref).months);
  const runway = runwayMonths(walletTotal, avg);
  const shares = assetShares({ wallets: Math.max(0, walletTotal), savings });
  const runPct = runway === null ? 0 : Math.min(100, Math.round((runway / 6) * 100));

  return (
    <>
      <header className="pagehead"><div><h1>Aset</h1><p>Kekayaan bersihmu.</p></div></header>

      <section className="hero">
        <span className="k">Kekayaan bersih</span>
        <b className="v">{nw.net < 0 ? "−" : ""}{rupiah(Math.abs(nw.net))}</b>
        <div className="sub">aset dikurangi sisa pokok utang</div>
        <div className="two">
          <div><span className="k">Total aset</span><b>{rupiah(nw.assets)}</b></div>
          <div><span className="k">Sisa pokok utang</span><b>{rupiah(nw.debt)}</b></div>
        </div>
      </section>

      <section className="panel flush">
        <div className="panel-head"><h2>Komposisi</h2></div>
        {shares.length > 0 && <div className="ins"><SegBar items={shares} /></div>}
        <Link href="/wallets" className="li">
          <span className="ico"><Icon name="wallet" size={20} /></span>
          <div className="mid"><div className="t">Dompet</div><div className="s">{walletRows.length} dompet, uang yang siap dipakai</div></div>
          <div className="end"><b>{rupiah(walletTotal)}</b></div><span className="chev"><Icon name="chevR" size={18} /></span>
        </Link>
        <Link href="/investments" className="li">
          <span className="ico"><Icon name="piggy" size={20} /></span>
          <div className="mid"><div className="t">Tabungan & investasi</div><div className="s">nilai sekarang</div></div>
          <div className="end"><b>{rupiah(savings)}</b></div><span className="chev"><Icon name="chevR" size={18} /></span>
        </Link>
        <Link href="/loans" className="li">
          <span className="ico"><Icon name="bank" size={20} /></span>
          <div className="mid"><div className="t">Utang & cicilan</div><div className="s">sisa pokok</div></div>
          <div className="end"><b className={debt > 0 ? "neg" : ""}>{debt > 0 ? "−" : ""}{rupiah(debt)}</b></div><span className="chev"><Icon name="chevR" size={18} /></span>
        </Link>
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Dana darurat</h2></div>
        {runway === null ? (
          <p className="muted">Belum ada data pengeluaran untuk dihitung. Catat transaksi dulu.</p>
        ) : (
          <>
            <b className="big" style={{ fontSize: 30, letterSpacing: "-.04em" }}>{String(runway).replace(".", ",")} bulan</b>
            <p className="muted">Saldo dompet setara {String(runway).replace(".", ",")} bulan pengeluaran (rata-rata {rupiah(avg)} per bulan).</p>
            <div className="bar"><i className={runway < 3 ? "near" : ""} style={{ width: `${Math.max(2, runPct)}%` }} /></div>
            <p className="muted small">Patokan umum 3 sampai 6 bulan. Tabungan dan investasi tidak dihitung karena belum tentu bisa dicairkan cepat.</p>
          </>
        )}
      </section>
    </>
  );
}
