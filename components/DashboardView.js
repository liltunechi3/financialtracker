import Link from "next/link";
import Icon from "@/components/Icon";
import MonthPicker from "@/components/MonthPicker";
import BillsList from "@/components/BillsList";
import TargetPanel from "@/components/TargetPanel";
import { DayRing, compact } from "@/components/charts";
import { rupiah, daysUntil, kindOf, gram, iconOf, dayLabel } from "@/lib/format";
import { savingValue, keyOf, paceOf } from "@/lib/dashboard";
import { payInstallment } from "@/lib/actions";

const DAYS = ["SN", "SL", "RB", "KM", "JM", "SB", "MG"];
const TONE = { ok: "pos", near: "warn", over: "neg" };
const money = (n) => `${n < 0 ? "−" : ""}${rupiah(Math.abs(n))}`;

const MENU = [
  ["/transactions", "Transaksi", "swap"], ["/budgets", "Budget", "pie"], ["/goals", "Tabungan", "piggy"], ["/targets", "Target", "target"],
  ["/assets", "Aset", "scale"], ["/investments", "Investasi", "trend"], ["/loans", "Cicilan", "bank"], ["/review", "Tinjauan", "inbox"],
  ["/bills", "Tagihan", "calendar"], ["/automations", "Automasi", "repeat"], ["/reports", "Laporan", "bars"], ["/advisor", "Saran", "bulb"],
];

export default function DashboardView({ s, usage, goals, savings, loans, bills, targets = [], recent, month, cells, progress, name, pending = 0, sources = { count: 0, total: 0 }, worth = null, carry = 0, canPay = true }) {
  const top = s.topCategory;
  const top3 = s.categories.slice(0, 3).reduce((a, c) => a + c.share, 0);
  const limitBy = Object.fromEntries(usage.rows.map((r) => [r.category, r]));
  const activeLoans = loans.items.filter((l) => l.remainingCount > 0);
  const dayPct = progress.days ? Math.round((progress.day / progress.days) * 100) : 0;
  const monthName = month.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const m = keyOf(month);

  const dueSoon = bills.rows.filter((r) => r.status === "late" || r.status === "soon").length
    + activeLoans.filter((l) => daysUntil(l.next.due_date) <= 3).length;
  const budgetLeft = usage.limit - usage.spent;
  const perDay = progress.current && progress.left > 0 ? Math.max(0, budgetLeft) / progress.left : null;
  const paceRows = [...usage.rows].sort((a, b) => b.limit - a.limit).slice(0, 3);

  return (
    <>
      <header className="pagehead">
        <div><h1>Dashboard</h1><p>Halo, {name}</p></div>
        <div className="acts">
          <Link href="/reports" className="ibtn" aria-label="Laporan"><Icon name="bars" size={22} /></Link>
          <Link href="/transactions?type=expense#tambah" className="ibtn fill" aria-label="Catat transaksi"><Icon name="plus" size={24} /></Link>
        </div>
      </header>
      <MonthPicker path="/dashboard" month={month} />

      {pending > 0 && (
        <Link href="/review" className="banner">
          <span className="ico"><Icon name="inbox" size={20} /></span>
          {pending} transaksi menunggu tinjauan
          <span className="chev"><Icon name="chevR" size={18} /></span>
        </Link>
      )}

      {dueSoon > 0 && (
        <Link href={`/bills?month=${m}`} className="banner">
          <span className="ico"><Icon name="clock" size={20} /></span>
          {dueSoon} tagihan dan cicilan jatuh tempo dalam 3 hari
          <span className="chev"><Icon name="chevR" size={18} /></span>
        </Link>
      )}

      <section className="hero">
        <span className="k">Sisa uang</span>
        <b className="v">{money(carry + s.left)}</b>
        <div className="sub">
          {carry !== 0
            ? <>Sisa bulan lalu <b>{money(carry)}</b> · bulan ini <span className={s.left >= 0 ? "pos" : "neg"}>{s.left >= 0 ? "+" : "−"}{rupiah(Math.abs(s.left))}</span></>
            : s.income > 0 ? <><span className={s.left >= 0 ? "pos" : "neg"}>{Math.round((s.left / s.income) * 100)}%</span> dari pemasukan tersisa</> : "Belum ada pemasukan bulan ini"}
        </div>
        <div className="two">
          <div><span className="k">Pemasukan</span><b>{rupiah(s.income)}</b></div>
          <div><span className="k">Pengeluaran</span><b>{rupiah(s.expense)}</b></div>
          {s.saved > 0 && <div><span className="k">Ditabung</span><b>{rupiah(s.saved)}</b></div>}
        </div>
        {sources.count > 0 && (
          <Link href="/sources" className="sub">Saldo semua sumber <b>{sources.total < 0 ? "−" : ""}{rupiah(Math.abs(sources.total))}</b> · {sources.count} sumber</Link>
        )}
        {s.income > 0 && <div className="bar"><i style={{ width: `${Math.min(100, Math.round((s.expense / s.income) * 100))}%` }} /></div>}
        <p className="note">
          {usage.rows.length === 0
            ? "Belum ada budget bulan ini. Atur di menu Budget."
            : perDay !== null
              ? <>Sisa budget <b>{rupiah(Math.max(0, budgetLeft))}</b>, boleh dipakai <b>{rupiah(Math.round(perDay))}</b> per hari sampai akhir bulan.</>
              : <>Budget terpakai <b>{usage.pct}%</b> ({rupiah(usage.spent)} dari {rupiah(usage.limit)}).</>}
        </p>
      </section>

      {worth && (
        <Link href="/assets" className="panel worth">
          <div className="panel-head"><h2>Kekayaan bersih</h2><span className="chev"><Icon name="chevR" size={18} /></span></div>
          <b className="big">{money(worth.net)}</b>
          <p className="muted small">Aset {rupiah(worth.assets)} dikurangi sisa pokok utang {rupiah(worth.debt)}</p>
          <div className="worth-run">
            {!worth.hasEmergency ? (
              <span className="muted small">Belum ada tabungan jenis Dana darurat.</span>
            ) : worth.runway === null ? (
              <span className="muted small">Dana darurat {rupiah(worth.emergency)}. Catat pengeluaran dulu supaya bisa dihitung setara berapa bulan.</span>
            ) : (
              <>
                <b className={worth.runway < 3 ? "warn" : ""}>Dana darurat cukup {String(worth.runway).replace(".", ",")} bulan</b>
                <span className="muted small">
                  {worth.cash > 0 && worth.runwayWithCash > worth.runway ? `${String(worth.runwayWithCash).replace(".", ",")} bulan dengan saldo sumber · ` : ""}
                  patokan 3 sampai 6 bulan
                </span>
              </>
            )}
          </div>
        </Link>
      )}

      <section className="panel">
        <div className="panel-head"><h2>Menu utama</h2></div>
        <div className="mgrid">
          {MENU.map(([href, label, icon]) => (
            <Link key={label} href={href}><span className="ico"><Icon name={icon} size={26} /></span>{label}</Link>
          ))}
        </div>
      </section>

      {targets.length > 0 && <TargetPanel items={targets} />}

      <div className="cols">
        <section className="panel">
          <div className="panel-head"><h2>Progres pengeluaran</h2><Link href={`/budgets?month=${m}`}>Budget</Link></div>
          <div className="pace">
            <DayRing day={progress.day} days={progress.days} />
            <div>
              <h3>{progress.current ? "Jalannya bulan" : monthName}</h3>
              <div className="muted">{progress.current ? `Hari ${progress.day} dari ${progress.days}` : progress.day === 0 ? "Bulan belum dimulai" : "Bulan sudah selesai"}</div>
            </div>
          </div>
          {paceRows.length === 0 ? <p className="muted">Belum ada budget untuk dibandingkan. <Link href={`/budgets?month=${m}`}><b>Atur budget</b></Link></p> : paceRows.map((r) => {
            const p = paceOf(r.pct, dayPct);
            return (
              <div key={r.category} className="pacerow">
                <div className="top"><span>{r.category}<em className={TONE[p.tone]}>{p.label}</em></span><b>{r.pct}%</b></div>
                <div className="bar"><i className={r.status} style={{ width: `${Math.min(r.pct, 100)}%` }} /></div>
              </div>
            );
          })}
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Aktivitas bulan ini</h2></div>
          <div className="k" style={{ marginBottom: 6 }}>{monthName}</div>
          <div className="cal">
            {DAYS.map((d) => <span key={d} className="dh">{d}</span>)}
            {cells.map((c, i) => {
              if (!c) return <div key={`b${i}`} className="d blank" />;
              const net = c.income - c.expense;
              return (
                <div key={c.iso} className={`d${c.today ? " today" : ""}${c.future ? " future" : ""}`} style={{ "--h": c.heat }} title={`${c.iso}: masuk ${rupiah(c.income)}, keluar ${rupiah(c.expense)}`}>
                  <span className="n">{c.day}</span>
                  <span className={`a${net > 0 ? " in" : ""}`}>{net === 0 ? "" : `${net > 0 ? "+" : ""}${compact(net)}`}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="panel flush">
        <div className="panel-head"><h2>Pengeluaran ke mana?</h2><Link href={`/reports?month=${m}`}>Detail</Link></div>
        {s.categories.length === 0 ? <div className="empty">Belum ada pengeluaran bulan ini.</div> : (
          <>
            <div className="ins">
              <b className="big">{rupiah(s.expense)}</b>
              <p>
                Terbesar ke <b>{top.label}</b> ({top.share}%, {rupiah(top.value)}).
                {s.categories.length >= 3 && <> Tiga kategori teratas menyerap <b>{top3}%</b>.</>}
              </p>
            </div>
            {s.categories.map((c) => {
              const b = limitBy[c.label];
              return (
                <div className="li" key={c.label}>
                  <span className="ico"><Icon name={iconOf(c.label)} size={20} /></span>
                  <div className="mid">
                    <div className="t">{c.label}</div>
                    <div className="s">{c.share}% dari pengeluaran</div>
                    <div className="bar"><i style={{ width: `${Math.max(2, Math.round((c.value / top.value) * 100))}%` }} /></div>
                    {b && <div className={b.status === "over" ? "neg small" : "muted small"}>{b.remaining >= 0 ? `sisa budget ${rupiah(b.remaining)}` : `melebihi budget ${rupiah(-b.remaining)}`}</div>}
                  </div>
                  <div className="end"><b>{rupiah(c.value)}</b></div>
                </div>
              );
            })}
          </>
        )}
      </section>

      <div className="cols">
        <section className="panel flush">
          <div className="panel-head"><h2>Tabungan & investasi</h2><Link href="/goals">Kelola</Link></div>
          {goals.length === 0 && <div className="empty">Belum ada tabungan. <Link href="/goals"><b>Tambah</b></Link></div>}
          {goals.length > 0 && (
            <div className="ins"><b className="big">{rupiah(savings.value)}</b>
              {savings.monthNet !== 0 && <p><span className={savings.monthNet > 0 ? "pos" : "neg"}>{savings.monthNet > 0 ? "+" : "−"}{rupiah(Math.abs(savings.monthNet))}</span> bulan ini</p>}
            </div>
          )}
          {goals.map((g) => {
            const k = kindOf(g.kind);
            const pct = g.target_amount ? Math.round((g.saved_amount / g.target_amount) * 100) : null;
            return (
              <Link key={g.id} href="/goals" className="li">
                <span className="ico"><Icon name={k.icon} size={20} /></span>
                <div className="mid">
                  <div className="t">{g.name}</div>
                  <div className="s">{k.label}{g.grams ? ` · ${gram(g.grams)}` : ""}{pct !== null ? ` · ${pct}% dari target` : ""}</div>
                  {pct !== null && <div className="bar"><i style={{ width: `${Math.min(pct, 100)}%` }} /></div>}
                </div>
                <div className="end"><b>{rupiah(savingValue(g))}</b></div>
              </Link>
            );
          })}
        </section>

        <section className="panel flush">
          <div className="panel-head"><h2>Cicilan</h2><Link href="/loans">Semua</Link></div>
          {activeLoans.length === 0 && <div className="empty">Tidak ada cicilan aktif.</div>}
          {activeLoans.length > 0 && (
            <div className="ins"><b className="big">{rupiah(loans.totals.monthly)}</b>
              <p>tagihan bulanan · total sisa <b>{rupiah(loans.totals.remainingAmount)}</b></p>
            </div>
          )}
          {activeLoans.map((l) => {
            const d = daysUntil(l.next.due_date);
            return (
              <div className="li" key={l.loan.id}>
                <span className="ico"><Icon name="bank" size={20} /></span>
                <div className="mid">
                  <div className="t">{l.loan.name}</div>
                  <div className="s">sisa {l.remainingCount} bulan · {rupiah(l.remainingAmount)}</div>
                  <div className={`s ${d < 0 ? "neg" : d <= 3 ? "warn" : ""}`}>
                    {d < 0 ? `terlambat ${-d} hari` : d === 0 ? "jatuh tempo hari ini" : `${d} hari lagi (${l.next.due_date})`}
                  </div>
                </div>
                <div className="end">
                  <b>{rupiah(l.next.amount)}</b>
                  {canPay && <form action={payInstallment}><input type="hidden" name="id" value={l.next.id} /><button className="small">Bayar</button></form>}
                </div>
              </div>
            );
          })}
        </section>
      </div>

      <section className="panel flush">
        <div className="panel-head"><h2>Tagihan rutin</h2><Link href={`/bills?month=${m}`}>Kelola</Link></div>
        {bills.rows.length === 0 ? <div className="empty">Belum ada tagihan rutin untuk bulan ini. <Link href={`/bills?month=${m}`}><b>Tambah</b></Link></div> : (
          <>
            <div className="ins"><b className="big">{rupiah(bills.remaining)}</b><p>belum dibayar dari {rupiah(bills.total)} · {bills.unpaidCount} tagihan</p></div>
            <BillsList rows={bills.rows} month={month} canPay={canPay} />
          </>
        )}
      </section>

      <section className="panel flush">
        <div className="panel-head"><h2>Transaksi terbaru</h2><Link href={`/transactions?month=${m}`}>Lihat semua</Link></div>
        {recent.length === 0 && <div className="empty">Belum ada transaksi.</div>}
        {recent.map((t) => (
          <div className="li" key={t.id}>
            <span className="ico"><Icon name={iconOf(t.category)} size={20} /></span>
            <div className="mid"><div className="t">{t.note || t.category}</div><div className="s">{t.category} · {dayLabel(t.occurred_on)}</div></div>
            <div className="end"><b className={t.type === "income" ? "pos" : ""}>{t.type === "income" ? "+" : "−"}{rupiah(t.amount)}</b></div>
          </div>
        ))}
      </section>
    </>
  );
}
