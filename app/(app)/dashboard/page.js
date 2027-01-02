import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/supabase/user";
import DashboardView from "@/components/DashboardView";
import { summarize, sixMonthsAgoStart, parseMonth, monthRange, budgetUsage, savingsSummary, dailyTotals, calendarCells, monthProgress, savingValue } from "@/lib/dashboard";
import { wealthSummary } from "@/lib/assets";
import { loanStats } from "@/lib/loans";
import { billsForMonth } from "@/lib/bills";
import { targetProgress, earliestNeeded } from "@/lib/targets";
import { today } from "@/lib/format";
import { syncAutomations } from "@/lib/sync";
import { unassignedFlow } from "@/lib/unassigned";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }) {
  const supabase = createClient();
  const user = await getUser();
  const ref = parseMonth(searchParams?.month);
  const { from, to } = monthRange(ref);
  await syncAutomations(supabase, today());

  const [tx, budgets, goals, entries, loans, installments, bills, billPays, targets, pend, srcBal, loose, carry] = await Promise.all([
    supabase.from("transactions").select("id, type, amount, category, note, occurred_on").eq("status", "posted")
      .gte("occurred_on", sixMonthsAgoStart(ref)).lt("occurred_on", to)
      .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("budgets").select("id, category, monthly_limit").eq("month", from),
    supabase.from("goals").select("id, name, kind, target_amount, saved_amount, current_value").order("created_at"),
    supabase.from("savings_entries").select("amount").eq("opening", false).gte("occurred_on", from).lt("occurred_on", to),
    supabase.from("loans").select("id, name").order("created_at"),
    supabase.from("loan_installments").select("id, loan_id, installment_no, due_date, amount, principal_part, paid_on"),
    supabase.from("recurring_bills").select("id, name, amount, category, due_day, start_month").order("created_at"),
    supabase.from("bill_payments").select("bill_id, month, amount, paid_on").eq("month", from),
    supabase.from("targets").select("*").order("year").order("created_at"),
    supabase.from("transactions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("wallet_balances").select("balance"),
    unassignedFlow(supabase),
    supabase.rpc("carryover", { p_before: from }),
  ]);

  const transactions = tx.data ?? [];
  const s = summarize(transactions, ref);
  const goalRows = goals.data ?? [];
  // target yang masih berjalan: tahun berjalan atau berikutnya
  const activeTargets = (targets.data ?? []).filter((t) => t.year >= Number(today().slice(0, 4)));
  const { data: targetEntries } = activeTargets.length
    ? await supabase.from("savings_entries").select("goal_id, amount, grams, occurred_on, opening")
        .gte("occurred_on", earliestNeeded(activeTargets, today()))
    : { data: [] };

  const cash = (srcBal.data ?? []).reduce((a, b) => a + Number(b.balance || 0), 0) + loose;
  const worth = wealthSummary({
    items: goalRows.map((g) => ({ kind: g.kind, value: Number(savingValue(g)) })),
    debt: loanStats(loans.data ?? [], installments.data ?? []).totals.remainingPrincipal,
    cash,
    months: s.months,
  });

  return (
    <DashboardView
      s={s}
      worth={worth}
      carry={Number(carry.data ?? 0)}
      usage={budgetUsage(budgets.data ?? [], s.categories)}
      goals={goalRows}
      savings={savingsSummary(goalRows, entries.data ?? [])}
      loans={loanStats(loans.data ?? [], installments.data ?? [])}
      bills={billsForMonth(bills.data ?? [], billPays.data ?? [], ref, today())}
      targets={activeTargets.map((t) => targetProgress(t, goalRows, targetEntries ?? [], today()))}
      recent={transactions.filter((t) => t.occurred_on >= from).slice(0, 6)}
      month={ref}
      pending={pend.count ?? 0}
      sources={{ count: (srcBal.data ?? []).length, total: cash }}
      cells={calendarCells(ref, dailyTotals(transactions, ref), today())}
      progress={monthProgress(ref, today())}
      name={(user?.email ?? "").split("@")[0] || "kamu"}
    />
  );
}
