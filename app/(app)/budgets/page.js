import { createClient } from "@/lib/supabase/server";
import { saveBudget, deleteBudget, copyBudgets } from "@/lib/actions";
import { rupiah, iconOf, CATEGORIES, extraExpenseCategories } from "@/lib/format";
import BudgetForm from "@/components/BudgetForm";
import Icon from "@/components/Icon";
import MonthPicker from "@/components/MonthPicker";
import { parseMonth, monthRange, shiftMonth, summarize, budgetUsage } from "@/lib/dashboard";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function Budgets({ searchParams }) {
  const supabase = createClient();
  const ref = parseMonth(searchParams?.month);
  const { from, to } = monthRange(ref);
  const prev = monthRange(shiftMonth(ref, -1)).from;

  const [budgets, tx, prevBudgets, allBudgetNames] = await Promise.all([
    supabase.from("budgets").select("id, category, monthly_limit").eq("month", from),
    supabase.from("transactions").select("type, amount, category, occurred_on").eq("status", "posted").eq("type", "expense").gte("occurred_on", from).lt("occurred_on", to),
    supabase.from("budgets").select("id", { count: "exact", head: true }).eq("month", prev),
    supabase.from("budgets").select("category"),
  ]);

  const usage = budgetUsage(budgets.data ?? [], summarize(tx.data ?? [], ref).categories);
  const canCopy = (prevBudgets.count ?? 0) > 0;
  const prevLabel = shiftMonth(ref, -1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const left = usage.limit - usage.spent;
  // kategori buatan sendiri: dari semua budget dan dari pengeluaran bulan ini
  const extra = extraExpenseCategories([...(allBudgetNames.data ?? []).map((b) => b.category), ...usage.rows.map((r) => r.category), ...usage.unbudgeted.map((c) => c.label)]);

  return (
    <>
      <header className="pagehead"><div><h1>Budget</h1><p>Atur batas tiap kategori.</p></div></header>
      <MonthPicker path="/budgets" month={ref} />

      <section className="hero">
        <span className="k">Sisa budget</span>
        <b className="v">{left < 0 ? "−" : ""}{rupiah(Math.abs(left))}</b>
        <div className="sub">Terpakai {rupiah(usage.spent)} dari {rupiah(usage.limit)}</div>
        {usage.limit > 0 && <div className="bar"><i style={{ width: `${Math.min(usage.pct, 100)}%` }} /></div>}
      </section>

      {usage.rows.length === 0 && canCopy && (
        <form action={copyBudgets} className="panel copybar">
          <input type="hidden" name="from" value={prev} />
          <input type="hidden" name="to" value={from} />
          <span>Belum ada budget bulan ini. Pakai lagi budget {prevLabel}?</span>
          <button>Salin dari {prevLabel}</button>
        </form>
      )}

      <section className="panel flush">
        {usage.rows.length === 0 && <div className="empty">Belum ada budget untuk bulan ini.</div>}
        {usage.rows.map((r) => (
          <div key={r.id} className="brow">
            <div className="li">
              <span className="ico"><Icon name={iconOf(r.category)} size={20} /></span>
              <div className="mid">
                <div className="t">{r.category}</div>
                <div className="s">{rupiah(r.spent)} dari {rupiah(r.limit)}</div>
                <div className="bar"><i className={r.status} style={{ width: `${Math.min(r.pct, 100)}%` }} /></div>
              </div>
              <div className="end">
                {r.remaining >= 0 ? <><b>{rupiah(r.remaining)}</b><span>sisa</span></> : <><b className="neg">{rupiah(-r.remaining)}</b><span className="neg">melebihi</span></>}
              </div>
              <form action={deleteBudget}><input type="hidden" name="id" value={r.id} /><button className="tbtn" aria-label={`Hapus budget ${r.category}`}><Icon name="trash" size={18} /></button></form>
            </div>
            <details className="bedit">
              <summary>Ubah batas</summary>
              <form action={saveBudget} className="inline-form">
                <input type="hidden" name="month" value={from} />
                <input type="hidden" name="category" value={r.category} />
                <MoneyInput name="monthly_limit" decimals={2} defaultValue={String(r.limit)} placeholder="Batas baru (Rp)" required />
                <button className="small">Simpan</button>
              </form>
            </details>
          </div>
        ))}
      </section>

      <details className="add" open={usage.rows.length === 0 && !canCopy}>
        <summary><span className="dash"><Icon name="plus" size={20} /></span>Tambah budget</summary>
        <div className="body">
          <BudgetForm action={saveBudget} month={from} categories={CATEGORIES.expense} extra={extra} />
          <p className="muted small">Kategori yang sudah punya budget bulan ini akan diperbarui batasnya. Tulis nama baru lewat &ldquo;+ Kategori baru&rdquo; untuk kategori sendiri.</p>
        </div>
      </details>

      {usage.unbudgeted.length > 0 && (
        <section className="panel flush">
          <div className="panel-head"><h2>Pengeluaran tanpa budget</h2></div>
          {usage.unbudgeted.map((c) => (
            <div key={c.label} className="li">
              <span className="ico"><Icon name={iconOf(c.label)} size={20} /></span>
              <div className="mid"><div className="t">{c.label}</div><div className="s warn">Belum ada budget</div></div>
              <div className="end"><b>{rupiah(c.value)}</b></div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
