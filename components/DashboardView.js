import Link from "next/link";
import Icon from "@/components/Icon";
import MonthPicker from "@/components/MonthPicker";
import BillsList from "@/components/BillsList";
import TargetPanel from "@/components/TargetPanel";
import { Bars, Ring } from "@/components/charts";
import { rupiah, daysUntil, kindOf, gram } from "@/lib/format";
import { savingValue, keyOf } from "@/lib/dashboard";
import { payInstallment } from "@/lib/actions";

function Delta({ value, goodWhenUp }) {
  if (value === null) return <span className="muted">belum ada pembanding</span>;
  const up = value >= 0;
  return (
    <span className={up === goodWhenUp ? "pos" : "neg"}>
      {up ? "▲" : "▼"} {Math.abs(value)}% <span className="muted">dari bulan lalu</span>
    </span>
  );
}

function Stat({ label, value, dark, children }) {
  return (
    <div className={dark ? "stat dark" : "stat"}>
      <div className="stat-head">{label}</div>
      <b className="stat-value">{value}</b>
      <div className="stat-foot">{children}</div>
    </div>
  );
}

const sign = (n) => (n > 0 ? "+" : n < 0 ? "−" : "");

export default function DashboardView({ s, usage, goals, savings, loans, bills, targets = [], recent, month, canPay = true }) {
  const top = s.topCategory;
  const top3 = s.categories.slice(0, 3).reduce((a, c) => a + c.share, 0);
  const limitBy = Object.fromEntries(usage.rows.map((r) => [r.category, r]));
  const activeLoans = loans.items.filter((l) => l.remainingCount > 0);

  return (
    <>
      <header className="page-head">
        <div><h1>Dashboard</h1></div>
        <div className="quick">
          <Link href="/transactions?type=income" className="qbtn dark"><Icon name="plus" size={16} /> Pemasukan</Link>
          <Link href="/transactions?type=expense" className="qbtn"><Icon name="minus" size={16} /> Pengeluaran</Link>
        </div>
      </header>
      <MonthPicker path="/dashboard" month={month} />

      <section className="stats">
        <Stat dark label="Sisa bulan ini" value={`${s.net < 0 ? "−" : ""}${rupiah(Math.abs(s.net))}`}>
          <span className={s.net >= 0 ? "pos" : "neg"}>{s.savingsRate}%</span> <span className="soft">dari pemasukan tersisa</span>
        </Stat>
        <Stat label="Pemasukan" value={rupiah(s.income)}><Delta value={s.incomeChange} goodWhenUp /></Stat>
        <Stat label="Pengeluaran" value={rupiah(s.expense)}><Delta value={s.expenseChange} goodWhenUp={false} /></Stat>
        <Stat label="Tabungan & investasi" value={rupiah(savings.value)}>
          {savings.monthNet !== 0
            ? <><span className={savings.monthNet > 0 ? "pos" : "neg"}>{sign(savings.monthNet)}{rupiah(Math.abs(savings.monthNet))}</span> <span className="muted">bulan ini</span></>
            : <span className="muted">{goals.length ? "belum ada setoran bulan ini" : "belum ada tabungan"}</span>}
        </Stat>
      </section>

      {targets.length > 0 && <TargetPanel items={targets} />}

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head">
            <h2>Pengeluaran ke mana?</h2>
            <Link href={`/transactions?month=${keyOf(month)}`}>Detail</Link>
          </div>
          {s.categories.length === 0 ? <p className="muted">Belum ada pengeluaran bulan ini.</p> : (
            <>
              <div className="insight">
                <b className="big">{rupiah(s.expense)}</b>
                <p>
                  Terbesar ke <b>{top.label}</b> ({top.share}%, {rupiah(top.value)}).
                  {s.categories.length >= 3 && <> Tiga kategori teratas menyerap <b>{top3}%</b>.</>}
                </p>
              </div>
              <ol className="rank">
                {s.categories.map((c) => {
                  const b = limitBy[c.label];
                  return (
                    <li key={c.label}>
                      <div className="rank-top">
                        <span>{c.label}</span>
                        <span><b>{rupiah(c.value)}</b> <span className="muted">· {c.share}%</span></span>
                      </div>
                      <div className="bar"><i style={{ width: `${Math.max(2, Math.round((c.value / top.value) * 100))}%` }} /></div>
                      {b && (
                        <div className={b.status === "over" ? "neg small" : "muted small"}>
                          {b.remaining >= 0 ? `sisa budget ${rupiah(b.remaining)}` : `melebihi budget ${rupiah(-b.remaining)}`}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Pemasukan vs pengeluaran</h2></div>
          <Bars data={s.months} />
          <div className="legend"><span><i className="d-in" />Pemasukan</span><span><i className="d-out" />Pengeluaran</span></div>
        </section>
      </div>

      <div className="grid-3">
        <section className="panel">
          <div className="panel-head"><h2>Budget bulan ini</h2><Link href={`/budgets?month=${keyOf(month)}`}>Atur</Link></div>
          {usage.rows.length === 0 ? <p className="muted">Belum ada budget untuk bulan ini.</p> : (
            <>
              <div className="ring-wrap">
                <Ring pct={usage.pct} label="Budget terpakai" />
                <div>
                  <div className="muted">Terpakai</div>
                  <b>{rupiah(usage.spent)}</b>
                  <div className="muted">dari {rupiah(usage.limit)}</div>
                </div>
              </div>
              {usage.rows.slice(0, 4).map((r) => (
                <div key={r.category} className="bar-wrap">
                  <div className="row-lite"><span>{r.category}</span><span className={r.status === "over" ? "neg" : "muted"}>{r.pct}%</span></div>
                  <div className="bar"><i className={r.status} style={{ width: `${Math.min(r.pct, 100)}%` }} /></div>
                </div>
              ))}
            </>
          )}
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Tabungan & investasi</h2><Link href="/goals">Kelola</Link></div>
          {goals.length === 0 && <p className="muted">Belum ada tabungan. <Link href="/goals">Tambah</Link></p>}
          {goals.map((g) => {
            const k = kindOf(g.kind);
            const pct = g.target_amount ? Math.round((g.saved_amount / g.target_amount) * 100) : null;
            return (
              <div key={g.id} className="asset">
                <span className="chip"><Icon name={k.icon} /></span>
                <div className="grow">
                  <div className="row-lite"><b>{g.name}</b><b>{rupiah(savingValue(g))}</b></div>
                  <div className="muted small">{k.label}{g.grams ? ` · ${gram(g.grams)}` : ""}{pct !== null ? ` · ${pct}% dari target` : ""}</div>
                  {pct !== null && <div className="bar"><i style={{ width: `${Math.min(pct, 100)}%` }} /></div>}
                </div>
              </div>
            );
          })}
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Cicilan</h2><Link href="/loans">Semua</Link></div>
          {activeLoans.length === 0 && <p className="muted">Tidak ada cicilan aktif.</p>}
          {activeLoans.length > 0 && (
            <div className="muted small loan-total">
              Tagihan bulanan <b>{rupiah(loans.totals.monthly)}</b> · total sisa <b>{rupiah(loans.totals.remainingAmount)}</b>
            </div>
          )}
          {activeLoans.map((l) => {
            const d = daysUntil(l.next.due_date);
            return (
              <div className="loan" key={l.loan.id}>
                <div className="row-lite">
                  <b>{l.loan.name}</b>
                  <b>{rupiah(l.next.amount)}</b>
                </div>
                <div className="muted small">sisa {l.remainingCount} bulan · {rupiah(l.remainingAmount)}</div>
                <div className="row-lite">
                  <span className={d < 0 ? "neg small" : d <= 3 ? "warn small" : "muted small"}>
                    {d < 0 ? `terlambat ${-d} hari` : d === 0 ? "jatuh tempo hari ini" : `${d} hari lagi (${l.next.due_date})`}
                  </span>
                  {canPay && <form action={payInstallment}><input type="hidden" name="id" value={l.next.id} /><button className="small">Bayar</button></form>}
                </div>
              </div>
            );
          })}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head"><h2>Tagihan rutin</h2><Link href={`/bills?month=${keyOf(month)}`}>Kelola</Link></div>
        {bills.rows.length === 0 ? <p className="muted">Belum ada tagihan rutin untuk bulan ini. <Link href={`/bills?month=${keyOf(month)}`}>Tambah</Link></p> : (
          <>
            <div className="muted small loan-total">
              Belum dibayar <b>{rupiah(bills.remaining)}</b> dari {rupiah(bills.total)} · {bills.unpaidCount} tagihan
            </div>
            <BillsList rows={bills.rows} month={month} canPay={canPay} />
          </>
        )}
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Transaksi terbaru</h2><Link href="/transactions">Lihat semua</Link></div>
        {recent.length === 0 && <p className="muted">Belum ada transaksi.</p>}
        <div className="table">
          {recent.length > 0 && <div className="tx thead"><span>Tanggal</span><span>Catatan</span><span>Kategori</span><span className="num">Jumlah</span></div>}
          {recent.map((t) => (
            <div className="tx" key={t.id}>
              <span className="muted">{t.occurred_on}</span>
              <span>{t.note || "—"}</span>
              <span><em className="tag">{t.category}</em></span>
              <b className={`num ${t.type === "income" ? "pos" : "neg"}`}>{t.type === "income" ? "+" : "−"}{rupiah(t.amount)}</b>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
