import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import MonthPicker from "@/components/MonthPicker";
import { Bars, SegBar } from "@/components/charts";
import { rupiah, iconOf } from "@/lib/format";
import { summarize, incomeBySource, sixMonthsAgoStart, parseMonth, monthRange } from "@/lib/dashboard";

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
  const src = incomeBySource(data ?? [], ref);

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

      <section className="panel flush">
        <div className="panel-head"><h2>Pemasukan per kategori</h2><span className="muted small">6 bulan terakhir</span></div>
        {src.rows.length === 0 ? <div className="empty">Belum ada pemasukan dalam 6 bulan ini.</div> : src.rows.map((r) => (
          <div className="isrc" key={r.label}>
            <div className="li">
              <span className="ico"><Icon name={iconOf(r.label)} size={20} /></span>
              <div className="mid">
                <div className="t">{r.label}</div>
                <div className="s">{r.share}% · {src.span >= 2 && r.active === src.span ? "ada tiap bulan" : `ada ${r.active} dari ${src.span} bulan`}</div>
              </div>
              <div className="end"><b>{rupiah(r.total)}</b></div>
            </div>
            <div className="isrc-bars" aria-hidden="true">
              {r.cells.map((v, i) => (
                <span key={src.months[i].key} title={`${src.months[i].label}: ${rupiah(v)}`}>
                  <div className="col"><i style={{ height: v > 0 ? `${Math.max(6, Math.round((v / src.max) * 100))}%` : 0 }} /></div>
                  <em>{src.months[i].label}</em>
                </span>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Pemasukan vs pengeluaran</h2></div>
        <Bars data={s.months} />
        <div className="legend"><span><i className="d-in" />Pemasukan</span><span><i className="d-out" />Pengeluaran</span></div>
      </section>
    </>
  );
}
