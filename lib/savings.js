import { round2 } from "./numfmt.js";

// Efek membatalkan satu catatan (riwayat tabungan atau transaksi menabung) pada item tabungannya:
// setoran dikurangkan, penarikan dikembalikan. Tidak pernah di bawah nol. Gram hanya berubah bila catatannya punya gram.
export function reverseEffect(goal, entry) {
  const update = { saved_amount: Math.max(0, round2(Number(goal.saved_amount) - Number(entry.amount))) };
  if (entry.grams !== null && entry.grams !== undefined) {
    update.grams = Math.max(0, Math.round((Number(goal.grams ?? 0) - Number(entry.grams)) * 1000) / 1000);
  }
  return update;
}
