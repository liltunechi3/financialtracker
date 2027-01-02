import { createClient } from "@/lib/supabase/server";
import { addTarget, updateTarget, setTargetProgress, deleteTarget } from "@/lib/actions";
import { TargetItem } from "@/components/TargetPanel";
import Icon from "@/components/Icon";
import { today } from "@/lib/format";
import { TARGET_KINDS, targetProgress, earliestNeeded } from "@/lib/targets";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function Targets() {
  const supabase = createClient();
  const [targets, goals] = await Promise.all([
    supabase.from("targets").select("*").order("year").order("created_at"),
    supabase.from("goals").select("id, name, kind, saved_amount, current_value").order("created_at"),
  ]);
  const rows = targets.data ?? [];
  const goalRows = goals.data ?? [];
  const now = today();
  const { data: entries } = await supabase.from("savings_entries")
    .select("goal_id, amount, grams, occurred_on, opening").gte("occurred_on", earliestNeeded(rows, now));
  const year = Number(now.slice(0, 4));

  return (
    <>
      <header className="pagehead"><div><h1>Target</h1><p>Target sendiri, satuan sendiri.</p></div></header>

      {rows.length === 0 && (
        <section className="panel"><div className="empty">Belum ada target. Tambahkan di bawah, mis. emas 10 gram, tabungan Rp 100 jt, atau dana darurat.</div></section>
      )}

      {rows.map((t) => {
        const p = targetProgress(t, goalRows, entries ?? [], now);
        return (
          <section key={t.id} className="panel flush">
            <TargetItem p={p} />
            <div className="actions-row" style={{ padding: "0 22px 18px", marginTop: 0 }}>
              {t.kind === "manual" && (
                <form action={setTargetProgress} className="inline-form">
                  <input type="hidden" name="id" value={t.id} />
                  <MoneyInput name="current_value" decimals={3} placeholder={`Progres sekarang (${t.unit})`} aria-label="Progres sekarang" required />
                  <button>Perbarui progres</button>
                </form>
              )}
              <form action={deleteTarget}><input type="hidden" name="id" value={t.id} /><button className="ghost small">Hapus</button></form>
            </div>
            <details className="bedit flat">
              <summary>Ubah target</summary>
              <form action={updateTarget} className="form tedit">
                <input type="hidden" name="id" value={t.id} />
                <input name="name" defaultValue={t.name} maxLength={60} placeholder="Nama" aria-label="Nama" required />
                <MoneyInput name="target_value" decimals={3} defaultValue={t.target_value} placeholder={`Target (${t.unit})`} aria-label="Target" required />
                <input name="year" inputMode="numeric" defaultValue={t.year} aria-label="Tahun" required />
                {t.kind === "goal" && (
                  <select name="goal_id" defaultValue={t.goal_id ?? ""} aria-label="Tabungan">
                    {goalRows.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                )}
                {t.kind === "savings" && (
                  <>
                    <MoneyInput name="start_value" decimals={2} defaultValue={t.start_value} placeholder="Tabungan saat mulai (Rp)" aria-label="Tabungan saat mulai" />
                    <input name="start_on" type="date" defaultValue={t.start_on ?? now} aria-label="Tanggal mulai" />
                  </>
                )}
                {t.kind === "manual" && <input name="unit" defaultValue={t.unit === "Rp" ? "" : t.unit} maxLength={20} placeholder="Satuan (kosong = Rp)" aria-label="Satuan" />}
                <button>Simpan perubahan</button>
              </form>
            </details>
          </section>
        );
      })}

      <details className="add" open={rows.length === 0}>
        <summary><span className="dash"><Icon name="plus" size={20} /></span>Tambah target</summary>
        <div className="body">
          <form action={addTarget} className="form tform">
            <select name="kind" defaultValue="gold" aria-label="Jenis target">
              {TARGET_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
            <input name="name" placeholder="Nama (mis. Dana darurat, Baca buku)" aria-label="Nama" />
            <MoneyInput name="target_value" decimals={3} placeholder="Target (gram, Rp, atau jumlah)" aria-label="Target" required />
            <input name="year" inputMode="numeric" defaultValue={year} aria-label="Tahun" required />
            <select name="goal_id" className="k-goal" defaultValue="" aria-label="Tabungan">
              <option value="" disabled>Pilih tabungan…</option>
              {goalRows.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
            <MoneyInput name="start_value" decimals={2} className="k-savings" placeholder="Tabungan saat mulai (Rp)" aria-label="Tabungan saat mulai" />
            <input name="start_on" type="date" className="k-savings" defaultValue={now} aria-label="Tanggal mulai" />
            <input name="unit" className="k-manual" placeholder="Satuan (mis. buku, kg; kosong = Rp)" aria-label="Satuan" />
            <MoneyInput name="current_value" decimals={3} className="k-manual" placeholder="Progres sekarang" aria-label="Progres sekarang" />
            <button>Tambah</button>
          </form>
          <ul className="muted small hints">
            <li><b>Emas (gram):</b> gram yang dibeli sepanjang tahun itu, mulai dari 0. Isi gram saat Setor di menu Tabungan.</li>
            <li><b>Total tabungan:</b> saldo "tabungan saat mulai" pada tanggal itu, ditambah setoran bersih sesudahnya. Kosongkan untuk mulai dari Rp 0 pada 1 Januari.</li>
            <li><b>Satu tabungan:</b> mengikuti saldo satu item di menu Tabungan, mis. dana darurat.</li>
            <li><b>Target lain:</b> progresnya kamu isi sendiri, dengan satuan bebas.</li>
          </ul>
        </div>
      </details>
    </>
  );
}
