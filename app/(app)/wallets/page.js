import { createClient } from "@/lib/supabase/server";
import { addWallet, deleteWallet, setDefaultWallet, addTransfer } from "@/lib/actions";
import Icon from "@/components/Icon";
import { rupiah, today, dayLabel } from "@/lib/format";
import { WALLET_KINDS, groupWallets, totalBalance, withBalances } from "@/lib/wallets";

export const dynamic = "force-dynamic";

export default async function Wallets() {
  const supabase = createClient();
  const [wallets, balances, transfers] = await Promise.all([
    supabase.from("wallets").select("*").order("created_at"),
    supabase.from("wallet_balances").select("id, balance"),
    supabase.from("transfers").select("id, from_wallet, to_wallet, amount, occurred_on, note")
      .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(5),
  ]);
  const rows = withBalances(wallets.data ?? [], balances.data ?? []);
  const groups = groupWallets(rows);
  const nameOf = Object.fromEntries(rows.map((w) => [w.id, w.name]));
  const total = totalBalance(rows);
  const def = rows.find((w) => w.is_default);

  return (
    <>
      <header className="pagehead"><div><h1>Dompet</h1><p>Di mana uangmu disimpan.</p></div></header>

      <section className="hero">
        <span className="k">Total saldo</span>
        <b className="v">{total < 0 ? "−" : ""}{rupiah(Math.abs(total))}</b>
        <div className="sub">dari {rows.length} dompet{def ? ` · dompet utama: ${def.name}` : ""}</div>
        <p className="note">Transaksi tanpa dompet dihitung ke dompet utama. Uang di dompet bukan tabungan, jadi tidak masuk hitungan target tabungan.</p>
      </section>

      {rows.length === 0 && <section className="panel"><div className="empty">Belum ada dompet. Tambahkan dompet pertamamu di bawah, mis. Tunai atau rekening bank.</div></section>}
      {groups.map((g) => (
        <section className="panel flush" key={g.value}>
          <div className="panel-head"><h2>{g.label}</h2><span className="muted">{rupiah(g.total)}</span></div>
          {g.items.map((w) => (
            <div className="li" key={w.id}>
              <span className="ico"><Icon name={g.icon} size={20} /></span>
              <div className="mid">
                <div className="t">{w.name}{w.is_default ? <span className="muted small"> · utama</span> : null}</div>
                <div className="s">saldo awal {rupiah(w.opening_balance)} per {dayLabel(w.opening_date)}</div>
              </div>
              <div className="end"><b className={w.balance < 0 ? "neg" : ""}>{w.balance < 0 ? "−" : ""}{rupiah(Math.abs(w.balance))}</b></div>
              <form action={deleteWallet}><input type="hidden" name="id" value={w.id} /><button className="tbtn" aria-label={`Hapus ${w.name}`}><Icon name="trash" size={18} /></button></form>
            </div>
          ))}
        </section>
      ))}

      <details className="add" open={rows.length === 0}>
        <summary><span className="dash"><Icon name="plus" size={20} /></span>Tambah dompet</summary>
        <div className="body">
          <form action={addWallet} className="form">
            <input name="name" placeholder="Nama (mis. Tunai, BCA, GoPay)" required />
            <select name="kind" defaultValue="bank" aria-label="Jenis">
              {WALLET_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
            <input name="opening_balance" inputMode="numeric" placeholder="Saldo sekarang (Rp)" />
            <label>Per tanggal <input name="opening_date" type="date" defaultValue={today()} /></label>
            <button>Tambah</button>
          </form>
          <p className="muted small">Isi saldo seperti hari ini. Hanya transaksi sejak tanggal itu yang menambah atau mengurangi saldo.</p>
        </div>
      </details>

      {rows.length >= 2 && (
        <details className="add">
          <summary><span className="dash"><Icon name="swap" size={20} /></span>Pindahkan uang antar dompet</summary>
          <div className="body">
            <form action={addTransfer} className="form">
              <select name="from_wallet" aria-label="Dari" defaultValue={rows[0].id}>{rows.map((w) => <option key={w.id} value={w.id}>Dari {w.name}</option>)}</select>
              <select name="to_wallet" aria-label="Ke" defaultValue={rows[1].id}>{rows.map((w) => <option key={w.id} value={w.id}>Ke {w.name}</option>)}</select>
              <input name="amount" inputMode="numeric" placeholder="Jumlah (Rp)" required />
              <input name="note" placeholder="Catatan (opsional)" />
              <input name="occurred_on" type="date" defaultValue={today()} aria-label="Tanggal" />
              <button>Pindahkan</button>
            </form>
            <p className="muted small">Transfer tidak dihitung sebagai pemasukan atau pengeluaran.</p>
          </div>
        </details>
      )}

      {rows.length >= 2 && (
        <details className="add">
          <summary><span className="dash"><Icon name="check" size={20} /></span>Ganti dompet utama</summary>
          <div className="body">
            <form action={setDefaultWallet} className="form">
              <select name="id" defaultValue={def?.id} aria-label="Dompet utama">{rows.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
              <button>Simpan</button>
            </form>
          </div>
        </details>
      )}

      {(transfers.data ?? []).length > 0 && (
        <section className="panel flush">
          <div className="panel-head"><h2>Transfer terakhir</h2></div>
          {transfers.data.map((t) => (
            <div className="li" key={t.id}>
              <span className="ico"><Icon name="swap" size={20} /></span>
              <div className="mid"><div className="t">{nameOf[t.from_wallet] ?? "?"} → {nameOf[t.to_wallet] ?? "?"}</div><div className="s">{dayLabel(t.occurred_on)}{t.note ? ` · ${t.note}` : ""}</div></div>
              <div className="end"><b>{rupiah(t.amount)}</b></div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
