import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import { fmtUnit } from "@/components/TargetPanel";
import { today, daysUntil } from "@/lib/format";
import { summarize, sixMonthsAgoStart, parseMonth, monthRange, budgetUsage } from "@/lib/dashboard";
import { loanStats } from "@/lib/loans";
import { billsForMonth } from "@/lib/bills";
import { targetProgress, earliestNeeded } from "@/lib/targets";
import { totalBalance, withBalances } from "@/lib/wallets";
import { avgMonthlyExpense, runwayMonths } from "@/lib/assets";
import { buildAdvice } from "@/lib/advice";
import { syncAutomations } from "@/lib/sync";

export const dynamic = "force-dynamic";

const ICON = { bad: "alert", warn: "alert", info: "bulb", good: "check" };
const TONE = { bad: "neg", warn: "warn", info: "", good: "pos" };

export default async function Advisor() {
  const supabase = createClient();
  const now = today();
  await syncAutomations(supabase, now);
  const ref = parseMonth(now.slice(0, 7));
  const { from, to } = monthRange(ref);

  const [tx, budgets, loans, inst, bills, pays, wallets, balances, pend, targets, goals] = await Promise.all([
    supabase.from("transactions").select("type, amount, category, occurred_on").eq("status", "posted").gte("occurred_on", sixMonthsAgoStart(ref)).lt("occurred_on", to),
    supabase.from("budgets").select("id, category, monthly_limit").eq("month", from),
    supabase.from("loans").select("id, name"),
    supabase.from("loan_installments").select("id, loan_id, installment_no, due_date, amount, principal_part, paid_on"),
    supabase.from("recurring_bills").select("id, name, amount, category, due_day, start_month"),
    supabase.from("bill_payments").select("bill_id, month, amount, paid_on").eq("month", from),
    supabase.from("wallets").select("id"),
    supabase.from("wallet_balances").select("id, balance"),
    supabase.from("transactions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("targets").select("*").order("year"),
    supabase.from("goals").select("id, name, kind, saved_amount, current_value"),
  ]);

  const s = summarize(tx.data ?? [], ref);
  const loanInfo = loanStats(loans.data ?? [], inst.data ?? []);
  loanInfo.items = loanInfo.items.map((l) => ({ ...l, nextDays: l.next ? daysUntil(l.next.due_date) : undefined }));
  const walletRows = withBalances(wallets.data ?? [], balances.data ?? []);
  const live = (targets.data ?? []).filter((t) => t.year >= Number(now.slice(0, 4)));
  const { data: entries } = live.length
    ? await supabase.from("savings_entries").select("goal_id, amount, grams, occurred_on, opening").gte("occurred_on", earliestNeeded(live, now))
    : { data: [] };
  const behind = live.map((t) => targetProgress(t, goals.data ?? [], entries ?? [], now)).filter((p) => p.behind > 0)
    .map((p) => ({ name: p.name, text: fmtUnit(p.unit, p.behind) }));

  const advice = buildAdvice({
    usage: budgetUsage(budgets.data ?? [], s.categories), s,
    bills: billsForMonth(bills.data ?? [], pays.data ?? [], ref, now), loans: loanInfo,
    runway: runwayMonths(totalBalance(walletRows), avgMonthlyExpense(s.months)),
    pending: pend.count ?? 0, behind, walletCount: walletRows.length,
  });
  const attention = advice.filter((a) => a.tone === "bad" || a.tone === "warn").length;
  const good = advice.filter((a) => a.tone === "good").length;

  return (
    <>
      <header className="pagehead"><div><h1>Saran</h1><p>Hal yang perlu kamu perhatikan.</p></div></header>

      <section className="hero">
        <span className="k">Ringkasan bulan ini</span>
        <b className="v">{attention === 0 ? "Aman" : `${attention} perlu perhatian`}</b>
        <div className="sub">{good > 0 ? `${good} kabar baik` : "dihitung dari budget, tagihan, cicilan, dan tabunganmu"}</div>
      </section>

      <section className="panel flush">
        {advice.length === 0 && <div className="empty">Belum ada yang perlu disarankan. Catat transaksi dan atur budget supaya saran muncul.</div>}
        {advice.map((a, i) => (
          <Link key={i} href={a.href} className="li">
            <span className={`ico ${TONE[a.tone]}`}><Icon name={ICON[a.tone]} size={20} /></span>
            <div className="mid"><div className="t">{a.title}</div><div className="s">{a.text}</div></div>
            <span className="chev"><Icon name="chevR" size={18} /></span>
          </Link>
        ))}
      </section>
      <p className="muted small">Saran ini dihitung dengan aturan sederhana atas datamu, bukan AI, dan bukan nasihat keuangan profesional.</p>
    </>
  );
}
