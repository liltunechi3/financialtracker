import { createClient } from "@/lib/supabase/server";
import { approveTransaction, rejectTransaction, approveAll } from "@/lib/actions";
import Icon from "@/components/Icon";
import { rupiah, today, dayLabel, iconOf } from "@/lib/format";
import { syncAutomations } from "@/lib/sync";

export const dynamic = "force-dynamic";

export default async function Review() {
  const supabase = createClient();
  await syncAutomations(supabase, today());
  const [tx, sources] = await Promise.all([
    supabase.from("transactions").select("id, type, amount, category, note, occurred_on, wallet_id").eq("status", "pending")
      .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("wallets").select("id, name"),
  ]);
  const sourceName = Object.fromEntries((sources.data ?? []).map((w) => [w.id, w.name]));
  const rows = tx.data ?? [];

  return (
    <>
      <header className="pagehead">
        <div><h1>Tinjauan</h1><p>Setujui supaya masuk hitungan.</p></div>
      </header>

      {rows.length === 0 ? (
        <section className="panel"><div className="empty">Tidak ada transaksi yang menunggu. Transaksi dari Automasi akan muncul di sini saat tanggalnya tiba.</div></section>
      ) : (
        <>
          <form action={approveAll} className="panel copybar">
            <span>{rows.length} transaksi menunggu persetujuan.</span>
            <button>Setujui semua</button>
          </form>
          <section className="panel flush">
            {rows.map((t) => (
              <div className="li" key={t.id}>
                <span className="ico"><Icon name={iconOf(t.category)} size={20} /></span>
                <div className="mid">
                  <div className="t">{t.note || t.category}</div>
                  <div className="s">{t.category} · {dayLabel(t.occurred_on)}{t.wallet_id && sourceName[t.wallet_id] ? ` · ${sourceName[t.wallet_id]}` : ""}</div>
                </div>
                <div className="end">
                  <b className={t.type === "income" ? "pos" : ""}>{t.type === "income" ? "+" : "−"}{rupiah(t.amount)}</b>
                  <form action={approveTransaction}><input type="hidden" name="id" value={t.id} /><button className="small">Setujui</button></form>
                </div>
                <form action={rejectTransaction}><input type="hidden" name="id" value={t.id} /><button className="tbtn" aria-label="Tolak transaksi"><Icon name="trash" size={18} /></button></form>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
