import { createClient } from "@/lib/supabase/server";
import { addGoal, addTransaction, moveGoal, setGoalValue, deleteGoal, deleteSavingEntry } from "@/lib/actions";
import Icon from "@/components/Icon";
import TxForm from "@/components/TxForm";
import { rupiah, gram, today, SAVING_KINDS, kindOf, CATEGORIES } from "@/lib/format";
import { savingsSummary, savingValue } from "@/lib/dashboard";
import MoneyInput from "@/components/MoneyInput";

export const dynamic = "force-dynamic";

export default async function Goals() {
  const supabase = createClient();
  const [goals, entries, sources] = await Promise.all([
    supabase.from("goals").select("*").order("created_at"),
    supabase.from("savings_entries").select("id, goal_id, amount, note, occurred_on, grams")
      .order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(300),
    supabase.from("wallets").select("id, name").order("created_at"),
  ]);
  const rows = goals.data ?? [];
  const sum = savingsSummary(rows);
  const historyOf = (id) => (entries.data ?? []).filter((e) => e.goal_id === id);

  return (
    <>
      <header className="pagehead"><div><h1>Tabungan</h1><p>Tingkatkan kekayaanmu.</p></div></header>

      <section className="hero">
        <span className="k">Total nilai</span>
        <b className="v">{rupiah(sum.value)}</b>
        <div className="sub">dari {rows.length} tabungan dan investasi</div>
        <div className="two">
          <div><span className="k">Total setoran</span><b>{rupiah(sum.deposited)}</b></div>
          {sum.gain !== null && <div><span className="k">Untung / rugi</span><b className={sum.gain >= 0 ? "pos" : "neg"}>{sum.gain >= 0 ? "+" : "−"}{rupiah(Math.abs(sum.gain))}</b></div>}
        </div>
      </section>

      {rows.length > 0 && (
        <details className="add" open>
          <summary><span className="dash"><Icon name="plus" size={20} /></span>Setor tabungan</summary>
          <div className="body">
            <TxForm savingOnly action={addTransaction} goals={rows} categories={CATEGORIES} sources={sources.data ?? []} defaultDate={today()} />
          </div>
        </details>
      )}

      {rows.length === 0 && <section className="panel"><div className="empty">Belum ada tabungan atau investasi.</div></section>}
      {rows.map((g) => {
        const k = kindOf(g.kind);
        const value = Number(savingValue(g));
        const gain = g.current_value != null ? Number(g.current_value) - Number(g.saved_amount) : null;
        const pct = g.target_amount ? Math.round((value / g.target_amount) * 100) : null;
        return (
          <section key={g.id} className="panel flush">
            <div className="li">
              <span className="ico"><Icon name={k.icon} size={20} /></span>
              <div className="mid">
                <div className="t">{g.name}</div>
                <div className="s">{k.label}{g.grams ? ` · ${gram(g.grams)}` : ""}{g.deadline ? ` · tenggat ${g.deadline}` : ""}</div>
              </div>
              <form action={deleteGoal}><input type="hidden" name="id" value={g.id} /><button className="tbtn" aria-label={`Hapus ${g.name}`}><Icon name="trash" size={18} /></button></form>
            </div>
            <div className="ins" style={{ paddingTop: 0 }}>
              <b className="big">{rupiah(value)}</b>
              <p>
                {gain !== null
                  ? <span className={gain >= 0 ? "pos" : "neg"}>{gain >= 0 ? "▲ +" : "▼ −"}{rupiah(Math.abs(gain))}</span>
                  : <span>total setoran</span>}
                {gain !== null && <> dari setoran {rupiah(g.saved_amount)}</>}
              </p>
              {pct !== null && <><div className="bar"><i style={{ width: `${Math.min(pct, 100)}%` }} /></div><p>{pct}% dari target {rupiah(g.target_amount)}</p></>}
            </div>

            <details className="manage">
              <summary>Setor, tarik, atau perbarui nilai</summary>
              <div className="body">
                <form action={moveGoal} className="inline">
                  <input type="hidden" name="id" value={g.id} />
                  <MoneyInput name="amount" decimals={2} placeholder="Jumlah (Rp)" required />
                  {g.kind === "emas" && <MoneyInput name="grams" decimals={3} maxInt={7} placeholder="Gram" aria-label="Gram" style={{ maxWidth: 110 }} />}
                  <button name="direction" value="deposit">Setor</button>
                  <button name="direction" value="withdraw" className="ghost">Tarik</button>
                </form>
                <form action={setGoalValue} className="inline">
                  <input type="hidden" name="id" value={g.id} />
                  <MoneyInput name="current_value" decimals={2} placeholder="Nilai sekarang (Rp)" defaultValue={g.current_value} />
                  <button className="ghost">Perbarui nilai</button>
                </form>
                {historyOf(g.id).length > 0 && (
                  <ul className="history">
                    {historyOf(g.id).map((e) => (
                      <li key={e.id}>
                        <span className="muted">{e.occurred_on}{e.grams ? ` · ${e.grams > 0 ? "+" : "−"}${gram(Math.abs(e.grams))}` : ""}{e.note ? ` · ${e.note}` : ""}</span>
                        <b className={e.amount > 0 ? "pos" : "neg"}>{e.amount > 0 ? "+" : "−"}{rupiah(Math.abs(e.amount))}</b>
                        <form action={deleteSavingEntry}>
                          <input type="hidden" name="id" value={e.id} />
                          <button className="xbtn" aria-label="Hapus catatan ini" title="Hapus catatan ini (total tabungan ikut berubah)"><Icon name="trash" size={15} /></button>
                        </form>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </details>
          </section>
        );
      })}

      <details className="add" open={rows.length === 0}>
        <summary><span className="dash"><Icon name="plus" size={20} /></span>Tambah tabungan atau investasi</summary>
        <div className="body">
          <form action={addGoal} className="form">
            <input name="name" placeholder="Nama (mis. Emas Antam, BBCA, Dana darurat)" required />
            <select name="kind" defaultValue="dana_darurat" aria-label="Jenis">
              {SAVING_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
            <MoneyInput name="saved_amount" decimals={2} placeholder="Saldo awal (Rp)" />
            <MoneyInput name="grams" decimals={3} maxInt={7} placeholder="Gram awal (khusus emas)" />
            <MoneyInput name="target_amount" decimals={2} placeholder="Target (opsional)" />
            <input name="deadline" type="date" aria-label="Tenggat (opsional)" />
            <button>Tambah</button>
          </form>
        </div>
      </details>
    </>
  );
}
