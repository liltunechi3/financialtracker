import { createClient } from "@/lib/supabase/server";
import { saveBudget, deleteBudget, copyBudgets } from "@/lib/actions";
import { rupiah, CATEGORIES } from "@/lib/format";
import MonthPicker from "@/components/MonthPicker";
import { parseMonth, monthRange, shiftMonth, summarize, budgetUsage } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function Budgets({ searchParams }) {
  const supabase = createClient();
  const ref = parseMonth(searchParams?.month);
  const { from, to } = monthRange(ref);
  const prev = monthRange(shiftMonth(ref, -1)).from;

  const [budgets, tx, prevBudgets] = await Promise.all([
    supabase.from("budgets").select("id, category, monthly_limit").eq("month", from),
    supabase.from("transactions").select("type, amount, category, occurred_on").eq("type", "expense").gte("occurred_on", from).lt("occurred_on", to),
    supabase.from("budgets").select("id", { count: "exact", head: true }).eq("month", prev),
  ]);

  const usage = budgetUsage(budgets.data ?? [], summarize(tx.data ?? [], ref).categories);
  const canCopy = (prevBudgets.count ?? 0) > 0;
  const prevLabel = shiftMonth(ref, -1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  return (
    <>
      <h1>Budget bulanan</h1>
      <MonthPicker path="/budgets" month={ref} />

      <section className="cards">
        <div className="card"><span>Total budget</span><b>{rupiah(usage.limit)}</b></div>
        <div className="card"><span>Terpakai</span><b>{rupiah(usage.spent)}</b></div>
        <div className="card"><span>Sisa</span><b className={usage.limit - usage.spent < 0 ? "neg" : ""}>{rupiah(usage.limit - usage.spent)}</b></div>
      </section>

      <form action={saveBudget} className="panel form">
        <input type="hidden" name="month" value={from} />
        <select name="category">{CATEGORIES.expense.map((c) => <option key={c}>{c}</option>)}</select>
        <input name="monthly_limit" inputMode="numeric" placeholder="Batas bulan ini (Rp)" required />
        <button>Simpan</button>
      </form>

      {usage.rows.length === 0 && canCopy && (
        <form action={copyBudgets} className="panel copybar">
          <input type="hidden" name="from" value={prev} />
          <input type="hidden" name="to" value={from} />
          <span>Belum ada budget bulan ini. Pakai lagi budget {prevLabel}?</span>
          <button>Salin dari {prevLabel}</button>
        </form>
      )}

      <section className="panel">
        {usage.rows.length === 0 && <p className="muted">Belum ada budget untuk bulan ini.</p>}
        {usage.rows.map((r) => (
          <div key={r.id} className="bar-wrap">
            <div className="row-lite">
              <span><b>{r.category}</b> · {r.remaining >= 0 ? `sisa ${rupiah(r.remaining)}` : <span className="neg">melebihi {rupiah(-r.remaining)}</span>}</span>
              <form action={deleteBudget}><input type="hidden" name="id" value={r.id} /><button className="ghost small">Hapus</button></form>
            </div>
            <div className="bar"><i className={r.status} style={{ width: `${Math.min(r.pct, 100)}%` }} /></div>
            <div className="muted">{rupiah(r.spent)} dari {rupiah(r.limit)} ({r.pct}%)</div>
          </div>
        ))}
      </section>

      {usage.unbudgeted.length > 0 && (
        <section className="panel">
          <div className="panel-head"><h2>Pengeluaran tanpa budget</h2></div>
          {usage.unbudgeted.map((c) => (
            <div key={c.label} className="row-lite"><span>{c.label}</span><b>{rupiah(c.value)}</b></div>
          ))}
        </section>
      )}
    </>
  );
}
