import { createClient } from "@/lib/supabase/server";
import { addGoal, moveGoal, setGoalValue, deleteGoal, saveTarget, deleteTarget } from "@/lib/actions";
import TargetPanel from "@/components/TargetPanel";
import Icon from "@/components/Icon";
import { rupiah, gram, today, SAVING_KINDS, kindOf } from "@/lib/format";
import { savingsSummary, savingValue } from "@/lib/dashboard";
import { targetProgress } from "@/lib/targets";

export const dynamic = "force-dynamic";

export default async function Goals() {
  const supabase = createClient();
  const [goals, entries, targets, goldEntries] = await Promise.all([
    supabase.from("goals").select("*").order("created_at"),
    supabase.from("savings_entries").select("id, goal_id, amount, note, occurred_on, grams")
      .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(300),
    supabase.from("year_targets").select("id, year, gold_grams, savings_amount, savings_start, savings_start_on").order("year"),
    supabase.from("savings_entries").select("goal_id, amount, grams, occurred_on, opening").gte("occurred_on", `${today().slice(0, 4)}-01-01`),
  ]);
  const rows = goals.data ?? [];
  const targetRows = targets.data ?? [];
  const thisYear = Number(today().slice(0, 4));
  const active = targetRows.find((t) => t.year >= thisYear);
  const sum = savingsSummary(rows);
  const historyOf = (id) => (entries.data ?? []).filter((e) => e.goal_id === id).slice(0, 3);

  return (
    <>
      <h1>Tabungan & investasi</h1>

      <section className="cards">
        <div className="card"><span>Total nilai</span><b>{rupiah(sum.value)}</b></div>
        <div className="card"><span>Total setoran</span><b>{rupiah(sum.deposited)}</b></div>
        {sum.gain !== null && (
          <div className="card"><span>Untung / rugi</span><b className={sum.gain >= 0 ? "pos" : "neg"}>{sum.gain >= 0 ? "+" : "−"}{rupiah(Math.abs(sum.gain))}</b></div>
        )}
      </section>

      {active && <TargetPanel progress={targetProgress(active, rows, goldEntries.data ?? [], today())} />}

      <section className="panel">
        <div className="panel-head"><h2>Target tahunan</h2></div>
        <form action={saveTarget} className="form">
          <input name="year" inputMode="numeric" defaultValue={active?.year ?? thisYear} aria-label="Tahun" style={{ maxWidth: 110 }} required />
          <input name="gold_grams" inputMode="decimal" placeholder="Emas (gram)" defaultValue={active?.gold_grams ?? ""} />
          <input name="savings_amount" inputMode="numeric" placeholder="Target tabungan (Rp)" defaultValue={active?.savings_amount ?? ""} />
          <input name="savings_start" inputMode="numeric" placeholder="Tabungan saat mulai (Rp)" defaultValue={active?.savings_start || ""} />
          <input name="savings_start_on" type="date" aria-label="Tanggal mulai" defaultValue={active?.savings_start_on ?? today()} />
          <button>Simpan target</button>
        </form>
        <p className="muted small" style={{ marginTop: 8 }}>Emas dihitung dari gram yang dibeli di tahun itu (mulai 0 gram). Tabungan dihitung dari saldo "tabungan saat mulai" pada tanggal itu, ditambah setoran bersih sesudahnya (setor dikurangi tarik, termasuk beli emas); naik-turun harga sesudah tanggal mulai tidak dihitung. Kosongkan saldo mulai untuk menghitung dari Rp 0 pada 1 Januari. Mengisi tahun yang sama memperbarui targetnya.</p>
        {targetRows.map((t) => (
          <div key={t.id} className="row-lite" style={{ marginTop: 8 }}>
            <span className="muted">{t.year}: {t.gold_grams ? gram(t.gold_grams) : "—"} emas · {t.savings_amount ? rupiah(t.savings_amount) : "—"}</span>
            <form action={deleteTarget}><input type="hidden" name="id" value={t.id} /><button className="ghost small">Hapus</button></form>
          </div>
        ))}
      </section>

      <form action={addGoal} className="panel form">
        <input name="name" placeholder="Nama (mis. Emas Antam, BBCA, Dana darurat)" required />
        <select name="kind" defaultValue="dana_darurat" aria-label="Jenis">
          {SAVING_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
        <input name="saved_amount" inputMode="numeric" placeholder="Saldo awal (Rp)" />
        <input name="grams" inputMode="decimal" placeholder="Gram awal (khusus emas)" />
        <input name="target_amount" inputMode="numeric" placeholder="Target (opsional)" />
        <input name="deadline" type="date" aria-label="Tenggat (opsional)" />
        <button>Tambah</button>
      </form>

      {rows.length === 0 && <section className="panel"><p className="muted">Belum ada tabungan atau investasi.</p></section>}
      {rows.map((g) => {
        const k = kindOf(g.kind);
        const value = Number(savingValue(g));
        const gain = g.current_value != null ? Number(g.current_value) - Number(g.saved_amount) : null;
        const pct = g.target_amount ? Math.round((value / g.target_amount) * 100) : null;
        return (
          <section key={g.id} className="panel">
            <div className="asset">
              <span className="chip"><Icon name={k.icon} /></span>
              <div className="grow">
                <div className="row-lite">
                  <span><b>{g.name}</b> <span className="muted">· {k.label}{g.grams ? ` · ${gram(g.grams)}` : ""}{g.deadline ? ` · tenggat ${g.deadline}` : ""}</span></span>
                  <form action={deleteGoal}><input type="hidden" name="id" value={g.id} /><button className="ghost small">Hapus</button></form>
                </div>
                <div className="asset-value">
                  <b className="big">{rupiah(value)}</b>
                  {gain !== null && <span className={gain >= 0 ? "pos" : "neg"}>{gain >= 0 ? "▲ +" : "▼ −"}{rupiah(Math.abs(gain))} dari setoran {rupiah(g.saved_amount)}</span>}
                  {gain === null && <span className="muted">total setoran</span>}
                </div>
                {pct !== null && (
                  <>
                    <div className="bar"><i style={{ width: `${Math.min(pct, 100)}%` }} /></div>
                    <div className="muted small">{pct}% dari target {rupiah(g.target_amount)}</div>
                  </>
                )}
              </div>
            </div>

            <div className="actions">
              <form action={moveGoal} className="inline">
                <input type="hidden" name="id" value={g.id} />
                <input name="amount" inputMode="numeric" placeholder="Jumlah (Rp)" required />
                {g.kind === "emas" && <input name="grams" inputMode="decimal" placeholder="Gram" aria-label="Gram" style={{ maxWidth: 90 }} />}
                <button name="direction" value="deposit">Setor</button>
                <button name="direction" value="withdraw" className="ghost">Tarik</button>
              </form>
              <form action={setGoalValue} className="inline">
                <input type="hidden" name="id" value={g.id} />
                <input name="current_value" inputMode="numeric" placeholder="Nilai sekarang (Rp)" defaultValue={g.current_value ?? ""} />
                <button className="ghost">Perbarui nilai</button>
              </form>
            </div>

            {historyOf(g.id).length > 0 && (
              <ul className="history">
                {historyOf(g.id).map((e) => (
                  <li key={e.id}>
                    <span className="muted">{e.occurred_on}{e.grams ? ` · ${e.grams > 0 ? "+" : "−"}${gram(Math.abs(e.grams))}` : ""}{e.note ? ` · ${e.note}` : ""}</span>
                    <b className={e.amount > 0 ? "pos" : "neg"}>{e.amount > 0 ? "+" : "−"}{rupiah(Math.abs(e.amount))}</b>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}
