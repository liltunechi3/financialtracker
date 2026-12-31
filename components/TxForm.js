"use client";
import { useState } from "react";
import MoneyInput from "@/components/MoneyInput";
import { rupiah } from "@/lib/format";

// Form catat transaksi. Jenis "Tabungan" mengganti pilihan kategori dengan pilihan item tabungan
// (dan kolom gram bila itemnya emas). Memilih kategori "Lainnya" memunculkan kolom tulis sendiri.
// Jenis "Tagihan" dan "Cicilan" memilih dari data di halaman Tagihan dan Cicilan: kategori dan nominalnya
// ditampilkan dari data itu (tidak diketik ulang), dan dibayar lewat aksi yang sama dengan tombol Bayar di sana.
// savingOnly: dipakai di halaman Tabungan, jenisnya terkunci Tabungan.
export default function TxForm({ action, goals, categories, sources = [], bills = [], installments = [], monthValue, defaultType = "expense", defaultDate, savingOnly = false }) {
  const [type, setType] = useState(savingOnly ? "saving" : defaultType);
  const [goalId, setGoalId] = useState(goals[0]?.id ?? "");
  const [cat, setCat] = useState("");
  const [billId, setBillId] = useState(bills[0]?.id ?? "");
  const [instId, setInstId] = useState(installments[0]?.id ?? "");
  const saving = type === "saving";
  const isBill = type === "bill";
  const isInst = type === "installment";
  const payment = isBill || isInst;
  const bill = bills.find((b) => b.id === billId) ?? bills[0];
  const inst = installments.find((i) => i.id === instId) ?? installments[0];
  const chosen = isBill ? bill : isInst ? inst : null;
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
          <option value="bill">Tagihan</option>
          <option value="installment">Cicilan</option>
        </select>
      )}
      {payment ? (
        <>
          {(isBill ? bills : installments).length === 0 ? (
            <select disabled aria-label={isBill ? "Tagihan" : "Cicilan"}>
              <option>{isBill ? "Semua tagihan bulan ini sudah dibayar" : "Tidak ada cicilan berjalan"}</option>
            </select>
          ) : isBill ? (
            <select name="id" value={bill.id} onChange={(e) => setBillId(e.target.value)} aria-label="Tagihan">
              {bills.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          ) : (
            <select name="id" value={inst.id} onChange={(e) => setInstId(e.target.value)} aria-label="Cicilan">
              {installments.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          )}
          {chosen && (
            <div className="paysum" aria-live="polite">
              <span>Kategori <b>{isBill ? chosen.category : "Cicilan"}</b></span>
              <span>Nominal <b>{rupiah(chosen.amount)}</b></span>
              <span>{isBill ? `Jatuh tempo ${chosen.dueDate}` : `Cicilan ke-${chosen.number} dari ${chosen.total} · jatuh tempo ${chosen.dueDate}`}</span>
            </div>
          )}
          {isBill && <input type="hidden" name="month" value={monthValue} />}
        </>
      ) : (
        <MoneyInput name="amount" decimals={2} placeholder="Jumlah (Rp)" required />
      )}
      {payment ? null : saving ? (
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
      {!payment && <input name="note" placeholder="Catatan (opsional)" />}
      {!payment && <input name="occurred_on" type="date" defaultValue={defaultDate} aria-label="Tanggal" />}
      <button disabled={(saving && goals.length === 0) || (payment && !chosen)}>{payment ? "Bayar" : saving ? "Setor" : "Tambah"}</button>
    </form>
  );
}
