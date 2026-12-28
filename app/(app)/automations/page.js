import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addAutomation, toggleAutomation, deleteAutomation } from "@/lib/actions";
import Icon from "@/components/Icon";
import { rupiah, today, dayLabel, iconOf, CATEGORIES } from "@/lib/format";
import { nextRun } from "@/lib/automations";
import { syncAutomations } from "@/lib/sync";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function Automations() {
  const supabase = createClient();
  const now = today();
  await syncAutomations(supabase, now);
  const [autos, runs, pend, sources] = await Promise.all([
    supabase.from("automations").select("*").order("created_at"),
    supabase.from("automation_runs").select("automation_id, month"),
    supabase.from("transactions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("wallets").select("id, name").order("created_at"),
  ]);
  const sourceName = Object.fromEntries((sources.data ?? []).map((w) => [w.id, w.name]));
  const rows = autos.data ?? [];
  const pending = pend.count ?? 0;

  return (
    <>
      <header className="pagehead"><div><h1>Automasi</h1><p>Transaksi rutin tanpa input berulang.</p></div></header>

      {pending > 0 && (
        <Link href="/review" className="banner">
          <span className="ico"><Icon name="inbox" size={20} /></span>{pending} transaksi menunggu tinjauan
          <span className="chev"><Icon name="chevR" size={18} /></span>
        </Link>
      )}

      <section className="panel flush">
        <div className="panel-head"><h2>Aturan aktif</h2></div>
        {rows.length === 0 && <div className="empty">Belum ada automasi. Contoh: gaji tiap tanggal 25, atau langganan internet tiap tanggal 5.</div>}
        {rows.map((a) => (
          <div className={`li${a.active ? "" : " paid"}`} key={a.id}>
            <span className="ico"><Icon name={iconOf(a.category)} size={20} /></span>
            <div className="mid">
              <div className="t">{a.name}</div>
              <div className="s">{a.type === "income" ? "Pemasukan" : "Pengeluaran"} · tiap tgl {a.day_of_month}{a.wallet_id && sourceName[a.wallet_id] ? ` · ${sourceName[a.wallet_id]}` : ""}</div>
              <div className="s">{a.active ? `berikutnya ${dayLabel(nextRun(a, runs.data ?? [], now))}` : "dijeda"}</div>
            </div>
            <div className="end">
              <b className={a.type === "income" ? "pos" : ""}>{a.type === "income" ? "+" : "−"}{rupiah(a.amount)}</b>
              <form action={toggleAutomation}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="active" value={String(!a.active)} /><button className="ghost small">{a.active ? "Jeda" : "Aktifkan"}</button></form>
            </div>
            <form action={deleteAutomation}><input type="hidden" name="id" value={a.id} /><button className="tbtn" aria-label={`Hapus ${a.name}`}><Icon name="trash" size={18} /></button></form>
          </div>
        ))}
      </section>

      <details className="add" open={rows.length === 0}>
        <summary><span className="dash"><Icon name="plus" size={20} /></span>Tambah automasi</summary>
        <div className="body">
          <form action={addAutomation} className="form">
            <input name="name" placeholder="Nama (mis. Gaji, Internet)" required />
            <select name="type" defaultValue="expense" aria-label="Jenis"><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option></select>
            <MoneyInput name="amount" decimals={2} placeholder="Jumlah (Rp)" required />
            {(sources.data ?? []).length > 0 && (
              <select name="wallet_id" defaultValue="" aria-label="Sumber"><option value="">Sumber utama</option>{sources.data.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
            )}
            <select name="category" defaultValue="Lainnya" aria-label="Kategori">
              {[...new Set([...CATEGORIES.expense, ...CATEGORIES.income])].map((c) => <option key={c}>{c}</option>)}
            </select>
            <input name="day_of_month" inputMode="numeric" placeholder="Tanggal tiap bulan (1-31)" required />
            <label>Mulai bulan <input name="start_month" type="month" defaultValue={now.slice(0, 7)} /></label>
            <button>Tambah</button>
          </form>
          <p className="muted small">Pada tanggalnya, transaksi dibuat otomatis dan menunggu persetujuanmu di Tinjauan. Sebelum disetujui, transaksi itu belum masuk saldo, budget, maupun laporan. Tanggal 31 di bulan yang lebih pendek jatuh ke hari terakhir bulan itu.</p>
        </div>
      </details>
    </>
  );
}
