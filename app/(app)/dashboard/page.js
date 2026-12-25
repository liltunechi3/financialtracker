import { createClient } from "@/lib/supabase/server";
import DashboardView from "@/components/DashboardView";
import { summarize, sixMonthsAgoStart, parseMonth, monthRange, budgetUsage, savingsSummary } from "@/lib/dashboard";
import { loanStats } from "@/lib/loans";
import { billsForMonth } from "@/lib/bills";
import { targetProgress } from "@/lib/targets";
import { today } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }) {
  const supabase = createClient();
  const ref = parseMonth(searchParams?.month);
  const { from, to } = monthRange(ref);

  const [tx, budgets, goals, entries, loans, installments, bills, billPays, targets, goldEntries] = await Promise.all([
    supabase.from("transactions").select("id, type, amount, category, note, occurred_on")
      .gte("occurred_on", sixMonthsAgoStart(ref)).lt("occurred_on", to)
      .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("budgets").select("id, category, monthly_limit").eq("month", from),
    supabase.from("goals").select("id, name, kind, target_amount, saved_amount, current_value").order("created_at"),
    supabase.from("savings_entries").select("amount").eq("opening", false).gte("occurred_on", from).lt("occurred_on", to),
    supabase.from("loans").select("id, name").order("created_at"),
    supabase.from("loan_installments").select("id, loan_id, installment_no, due_date, amount, principal_part, paid_on"),
    supabase.from("recurring_bills").select("id, name, amount, category, due_day, start_month").order("created_at"),
    supabase.from("bill_payments").select("bill_id, month, amount, paid_on").eq("month", from),
    supabase.from("year_targets").select("year, gold_grams, savings_amount, savings_start, savings_start_on").order("year"),
    supabase.from("savings_entries").select("goal_id, amount, grams, occurred_on, opening").gte("occurred_on", `${today().slice(0, 4)}-01-01`),
  ]);

  const transactions = tx.data ?? [];
  const s = summarize(transactions, ref);
  const goalRows = goals.data ?? [];
  // target terdekat: tahun berjalan atau berikutnya
  const target = (targets.data ?? []).find((t) => t.year >= Number(today().slice(0, 4)));

  return (
    <DashboardView
      s={s}
      usage={budgetUsage(budgets.data ?? [], s.categories)}
      goals={goalRows}
      savings={savingsSummary(goalRows, entries.data ?? [])}
      loans={loanStats(loans.data ?? [], installments.data ?? [])}
      bills={billsForMonth(bills.data ?? [], billPays.data ?? [], ref, today())}
      target={target ? targetProgress(target, goalRows, goldEntries.data ?? [], today()) : null}
      recent={transactions.filter((t) => t.occurred_on >= from).slice(0, 6)}
      month={ref}
    />
  );
}
