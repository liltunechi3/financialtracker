import { createClient } from "@/lib/supabase/server";
import DashboardView from "@/components/DashboardView";
import { summarize, sixMonthsAgoStart, parseMonth, monthRange, budgetUsage, savingsSummary } from "@/lib/dashboard";
import { loanStats } from "@/lib/loans";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }) {
  const supabase = createClient();
  const ref = parseMonth(searchParams?.month);
  const { from, to } = monthRange(ref);

  const [tx, budgets, goals, entries, loans, installments] = await Promise.all([
    supabase.from("transactions").select("id, type, amount, category, note, occurred_on")
      .gte("occurred_on", sixMonthsAgoStart(ref)).lt("occurred_on", to)
      .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("budgets").select("id, category, monthly_limit").eq("month", from),
    supabase.from("goals").select("id, name, kind, target_amount, saved_amount, current_value").order("created_at"),
    supabase.from("savings_entries").select("amount").gte("occurred_on", from).lt("occurred_on", to),
    supabase.from("loans").select("id, name").order("created_at"),
    supabase.from("loan_installments").select("id, loan_id, installment_no, due_date, amount, principal_part, paid_on"),
  ]);

  const transactions = tx.data ?? [];
  const s = summarize(transactions, ref);
  const goalRows = goals.data ?? [];

  return (
    <DashboardView
      s={s}
      usage={budgetUsage(budgets.data ?? [], s.categories)}
      goals={goalRows}
      savings={savingsSummary(goalRows, entries.data ?? [])}
      loans={loanStats(loans.data ?? [], installments.data ?? [])}
      recent={transactions.filter((t) => t.occurred_on >= from).slice(0, 6)}
      month={ref}
    />
  );
}
