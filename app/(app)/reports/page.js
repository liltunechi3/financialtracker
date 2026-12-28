import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import MonthPicker from "@/components/MonthPicker";
import { Bars, SegBar } from "@/components/charts";
import { rupiah, iconOf } from "@/lib/format";
import { summarize, sixMonthsAgoStart, parseMonth, monthRange } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

function Delta({ value, goodWhenUp }) {
  if (value === null) return <span className="foot">belum ada pembanding</span>;
  const up = value >= 0;
  return <span className={`foot ${up === goodWhenUp ? "pos" : "neg"}`}>{up ? "▲" : "▼"} {Math.abs(value)}% <span className="muted">vs bulan lalu</span></span>;
}

function Breakdown({ title, total, items, empty }) {
  return (
    <section className="panel flush">
      <div className="panel-head"><h2>{title}</h2></div>
      {items.length === 0 ? <div className="empty">{empty}</div> : (
        <>
          <div className="ins"><b className="big">{rupiah(total)}</b><SegBar items={items} /></div>
          {items.map((c) => (
            <div className="li" key={c.label}>
              <span className="ico"><Icon name={iconOf(c.label)} size={20} /></span>
              <div className="mid"><div className="t">{c.label}</div><div className="s">{c.share}%</div></div>
              <div className="end"><b>{rupiah(c.value)}</b></div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

export default async function Reports({ searchParams }) {
  const ref = parseMonth(searchParams?.month);
  const { to } = monthRange(ref);
  const { data } = await createClient().from("transactions").select("type, amount, category, occurred_on").eq("status", "posted")
    .gte("occurred_on", sixMonthsAgoStart(ref)).lt("occurred_on", to);
  const s = summarize(data ?? [], ref);

  return (
    <>
      <header className="pagehead"><div><h1>Laporan</h1><p>Analisa kebiasaan keuanganmu.</p></div></header>
      <MonthPicker path="/reports" month={ref} />

      <section className="tiles four">
        <div className="tile"><span className="k">Yang ditabung</span><b className={s.net < 0 ? "neg" : ""}>{s.net < 0 ? "−" : ""}{rupiah(Math.abs(s.net))}</b><span className="foot">sisa pemasukan − pengeluaran</span></div>
        <div className="tile"><span className="k">Rasio menabung</span><b>{s.savingsRate}%</b><span className="foot">dari pemasukan</span></div>
        <div className="tile"><span className="k">Pemasukan</span><b>{rupiah(s.income)}</b><Delta value={s.incomeChange} goodWhenUp /></div>
        <div className="tile"><span className="k">Pengeluaran</span><b>{rupiah(s.expense)}</b><Delta value={s.expenseChange} goodWhenUp={false} /></div>
      </section>

      <div className="cols">
        <Breakdown title="Dari mana uangmu" total={s.income} items={s.incomeCategories} empty="Belum ada pemasukan bulan ini." />
        <Breakdown title="Ke mana uangmu" total={s.expense} items={s.categories} empty="Belum ada pengeluaran bulan ini." />
      </div>

      <section className="panel">
        <div className="panel-head"><h2>Pemasukan vs pengeluaran</h2></div>
        <Bars data={s.months} />
        <div className="legend"><span><i className="d-in" />Pemasukan</span><span><i className="d-out" />Pengeluaran</span></div>
      </section>
    </>
  );
}
