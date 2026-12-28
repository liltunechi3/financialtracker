import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import Icon from "@/components/Icon";
import { rupiah, gram, kindOf } from "@/lib/format";
import { savingValue } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

const pct = (n) => `${n >= 0 ? "+" : "−"}${Math.abs(Math.round(n * 10) / 10).toLocaleString("id-ID")}%`;

export default async function Investments() {
  const { data } = await createClient().from("goals").select("*").neq("kind", "dana_darurat").order("created_at");
  const rows = (data ?? []).map((g) => {
    const cost = Number(g.saved_amount), value = Number(savingValue(g));
    const tracked = g.current_value != null;
    return { g, cost, value, tracked, gain: tracked ? value - cost : null, gainPct: tracked && cost > 0 ? ((value - cost) / cost) * 100 : null };
  });
  const cost = rows.reduce((a, r) => a + r.cost, 0), value = rows.reduce((a, r) => a + r.value, 0);
  const trackedRows = rows.filter((r) => r.tracked);
  const gain = trackedRows.reduce((a, r) => a + (r.value - r.cost), 0);
  const trackedCost = trackedRows.reduce((a, r) => a + r.cost, 0);

  return (
    <>
      <header className="pagehead">
        <div><h1>Investasi</h1><p>Emas, saham, dan lainnya.</p></div>
        <div className="acts"><Link href="/goals" className="ibtn fill" aria-label="Kelola tabungan"><Icon name="plus" size={24} /></Link></div>
      </header>

      <section className="hero">
        <span className="k">Nilai investasi</span>
        <b className="v">{rupiah(value)}</b>
        <div className="sub">
          {trackedRows.length ? <>
            <span className={gain >= 0 ? "pos" : "neg"}>{gain >= 0 ? "+" : "−"}{rupiah(Math.abs(gain))}</span>
            {trackedCost > 0 ? ` (${pct((gain / trackedCost) * 100)})` : ""} dari yang sudah dihitung nilainya
          </> : "Isi nilai sekarang di menu Tabungan untuk melihat untung rugi"}
        </div>
        <div className="two">
          <div><span className="k">Modal</span><b>{rupiah(cost)}</b></div>
          <div><span className="k">Jumlah aset</span><b>{rows.length}</b></div>
        </div>
      </section>

      <section className="panel flush">
        {rows.length === 0 && <div className="empty">Belum ada investasi. Tambahkan emas, saham, atau lainnya di menu <Link href="/goals"><b>Tabungan</b></Link>.</div>}
        {rows.map(({ g, cost: c, value: v, tracked, gain: gn, gainPct }) => {
          const k = kindOf(g.kind);
          return (
            <Link key={g.id} href="/goals" className="li">
              <span className="ico"><Icon name={k.icon} size={20} /></span>
              <div className="mid">
                <div className="t">{g.name}</div>
                <div className="s">{k.label}{g.grams ? ` · ${gram(g.grams)}` : ""} · modal {rupiah(c)}</div>
              </div>
              <div className="end">
                <b>{rupiah(v)}</b>
                {tracked ? <span className={gn >= 0 ? "pos" : "neg"}>{gn >= 0 ? "+" : "−"}{rupiah(Math.abs(gn))}{gainPct !== null ? ` (${pct(gainPct)})` : ""}</span> : <span>nilai belum diisi</span>}
              </div>
            </Link>
          );
        })}
      </section>
    </>
  );
}
