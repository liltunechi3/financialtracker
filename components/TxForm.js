"use client";
import { useState } from "react";

// Form catat transaksi. Jenis "Tabungan" mengganti pilihan kategori dengan pilihan item tabungan
// (dan kolom gram bila itemnya emas).
export default function TxForm({ action, goals, categories, defaultType, defaultDate }) {
  const [type, setType] = useState(defaultType);
  const [goalId, setGoalId] = useState(goals[0]?.id ?? "");
  const saving = type === "saving";
  const gold = saving && goals.find((g) => g.id === goalId)?.kind === "emas";

  return (
    <form action={action} className="form">
      <select name="type" value={type} onChange={(e) => setType(e.target.value)} aria-label="Jenis">
        <option value="expense">Pengeluaran</option>
        <option value="income">Pemasukan</option>
        <option value="saving">Tabungan</option>
      </select>
      <input name="amount" inputMode="numeric" placeholder="Jumlah (Rp)" required />
      {saving ? (
        goals.length === 0 ? (
          <select name="goal_id" aria-label="Tabungan" disabled><option>Belum ada item tabungan</option></select>
        ) : (
          <select name="goal_id" value={goalId} onChange={(e) => setGoalId(e.target.value)} aria-label="Masuk ke tabungan">
            {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )
      ) : (
        <select name="category" aria-label="Kategori">
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      )}
      {gold && <input name="grams" inputMode="decimal" placeholder="Gram emas (opsional)" />}
      <input name="note" placeholder="Catatan (opsional)" />
      <input name="occurred_on" type="date" defaultValue={defaultDate} aria-label="Tanggal" />
      <button disabled={saving && goals.length === 0}>Tambah</button>
    </form>
  );
}
