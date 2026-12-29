"use client";
import { useState } from "react";
import MoneyInput from "@/components/MoneyInput";

// Form catat transaksi. Jenis "Tabungan" mengganti pilihan kategori dengan pilihan item tabungan
// (dan kolom gram bila itemnya emas). Memilih kategori "Lainnya" memunculkan kolom tulis sendiri.
// savingOnly: dipakai di halaman Tabungan, jenisnya terkunci Tabungan.
export default function TxForm({ action, goals, categories, sources = [], defaultType = "expense", defaultDate, savingOnly = false }) {
  const [type, setType] = useState(savingOnly ? "saving" : defaultType);
  const [goalId, setGoalId] = useState(goals[0]?.id ?? "");
  const [cat, setCat] = useState("");
  const saving = type === "saving";
  const gold = saving && goals.find((g) => g.id === goalId)?.kind === "emas";
  const list = categories[type === "income" ? "income" : "expense"];
  const shownCat = list.includes(cat) ? cat : list[0];
  // Arah uang mengikuti jenis: pemasukan masuk ke sumber, pengeluaran dan tabungan keluar dari sumber.
  const srcLabel = type === "income" ? "Masuk ke" : saving ? "Disetor dari" : "Dibayar dari";

  return (
    <form action={action} className="form">
      {savingOnly ? (
        <input type="hidden" name="type" value="saving" />
      ) : (
        <select name="type" value={type} onChange={(e) => { setType(e.target.value); setCat(""); }} aria-label="Jenis">
          <option value="expense">Pengeluaran</option>
          <option value="income">Pemasukan</option>
          <option value="saving">Tabungan</option>
        </select>
      )}
      <MoneyInput name="amount" decimals={2} placeholder="Jumlah (Rp)" required />
      {saving ? (
        goals.length === 0 ? (
          <select name="goal_id" aria-label="Tabungan" disabled><option>Belum ada item tabungan</option></select>
        ) : (
          <select name="goal_id" value={goalId} onChange={(e) => setGoalId(e.target.value)} aria-label="Masuk ke tabungan">
            {goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        )
      ) : (
        <>
          <select name="category" value={shownCat} onChange={(e) => setCat(e.target.value)} aria-label="Kategori">
            {list.map((c) => <option key={c}>{c}</option>)}
          </select>
          {shownCat === "Lainnya" && <input name="custom_category" placeholder="Tulis kategori sendiri" maxLength={40} />}
        </>
      )}
      {sources.length > 0 && (
        <select name="wallet_id" defaultValue="" aria-label={srcLabel}>
          <option value="">{srcLabel} sumber utama</option>
          {sources.map((w) => <option key={w.id} value={w.id}>{srcLabel} {w.name}</option>)}
        </select>
      )}
      {gold && <MoneyInput name="grams" decimals={3} maxInt={7} placeholder="Gram emas (opsional)" />}
      <input name="note" placeholder="Catatan (opsional)" />
      <input name="occurred_on" type="date" defaultValue={defaultDate} aria-label="Tanggal" />
      <button disabled={saving && goals.length === 0}>{saving ? "Setor" : "Tambah"}</button>
    </form>
  );
}
