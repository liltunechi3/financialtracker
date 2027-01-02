import test from "node:test";
import assert from "node:assert/strict";
import { parseGrams, parseNumber, targetAmount, monthsLeft, earliestNeeded, targetProgress } from "../lib/targets.js";

const goals = [
  { id: "emas", name: "Emas", kind: "emas", saved_amount: 17180000, current_value: null },
  { id: "saham", name: "Saham SCMA", kind: "saham", saved_amount: 23000000, current_value: 10000000 },
  { id: "dana", name: "Dana darurat", kind: "dana_darurat", saved_amount: 4000000, current_value: null },
];
const gold = { id: "t1", name: "Emas", kind: "gold", unit: "gram", target_value: 10, year: 2027 };
const sav = { id: "t2", name: "Tabungan", kind: "savings", unit: "Rp", target_value: 100000000, year: 2027, start_value: 36180000, start_on: "2026-12-25" };

test("parseGrams: koma dan titik, serta input tidak valid", () => {
  assert.equal(parseGrams("6,5"), 6.5);
  assert.equal(parseGrams("0.83"), 0.83);
  assert.equal(parseGrams(" 1 "), 1);
  assert.equal(parseGrams("0"), null);
  assert.equal(parseGrams("abc"), null);
  assert.equal(parseGrams(undefined), null);
});

test("parseNumber: desimal koma, pemisah ribuan titik, dan input tidak valid", () => {
  assert.equal(parseNumber("62,5"), 62.5);
  assert.equal(parseNumber("1.250.000"), 1250000);
  assert.equal(parseNumber("1.234,5"), 1234.5);
  assert.equal(parseNumber("3.5"), 3.5);
  assert.equal(parseNumber("12"), 12);
  assert.equal(parseNumber("0"), 0);
  assert.equal(parseNumber("abc"), null);
  assert.equal(parseNumber("-5"), null);
  assert.equal(parseNumber(""), null);
  assert.equal(parseNumber(undefined), null);
});

test("monthsLeft: sebelum, selama, dan sesudah tahun target", () => {
  assert.equal(monthsLeft(2027, "2026-12-25"), 12);
  assert.equal(monthsLeft(2027, "2027-01-01"), 12);
  assert.equal(monthsLeft(2027, "2027-12-31"), 1);
  assert.equal(monthsLeft(2027, "2028-01-01"), 0);
});

test("earliestNeeded: tanggal mulai yang lebih awal dari awal tahun berjalan dipakai", () => {
  assert.equal(earliestNeeded([], "2026-12-25"), "2026-01-01");
  assert.equal(earliestNeeded([sav], "2026-12-25"), "2026-01-01");
  assert.equal(earliestNeeded([{ ...sav, start_on: "2025-11-03" }], "2026-12-25"), "2025-11-03");
});

test("emas sebelum tahun target: 0 gram, perlu 0,833 gram per bulan", () => {
  const p = targetProgress(gold, goals, [], "2026-12-25");
  assert.equal(p.started, false);
  assert.deepEqual([p.value, p.remaining, p.pct, p.behind, p.done], [0, 10, 0, 0, false]);
  assert.equal(p.perMonth, 0.833);
});

test("emas hanya menghitung gram bersih di tahun target pada tabungan emas, tanpa saldo awal", () => {
  const entries = [
    { goal_id: "emas", grams: 1, occurred_on: "2027-01-10" },
    { goal_id: "emas", grams: 0.5, occurred_on: "2027-02-10" },
    { goal_id: "emas", grams: -0.5, occurred_on: "2027-03-01" },
    { goal_id: "emas", grams: 3, occurred_on: "2027-02-11", opening: true },
    { goal_id: "emas", grams: 2, occurred_on: "2026-11-01" },
    { goal_id: "saham", grams: 5, occurred_on: "2027-02-01" },
    { goal_id: "emas", grams: null, occurred_on: "2027-02-02" },
  ];
  const p = targetProgress(gold, goals, entries, "2027-03-15");
  assert.deepEqual([p.value, p.remaining, p.pct, p.monthsLeft, p.perMonth], [1, 9, 10, 10, 0.9]);
});

test("di jalur atau tertinggal memakai bulan yang sudah penuh berlalu", () => {
  const e = (g) => [{ goal_id: "emas", grams: g, occurred_on: "2027-04-02" }];
  assert.equal(targetProgress(gold, goals, e(3), "2027-04-15").behind, 0);
  assert.equal(targetProgress(gold, goals, e(2), "2027-04-15").behind, 0.5);
});

test("tabungan dengan titik mulai: saldo awal ikut, perlu per bulan dibulatkan ke atas", () => {
  const p = targetProgress(sav, goals, [], "2026-12-25");
  assert.deepEqual([p.value, p.start, p.startOn, p.pct], [36180000, 36180000, "2026-12-25", 36]);
  assert.equal(p.remaining, 63820000);
  assert.equal(p.perMonth, Math.ceil(63820000 / 12));
  assert.equal(p.behind, 0);
});

test("tabungan menghitung setoran bersih sejak tanggal mulai sampai akhir tahun target", () => {
  const entries = [
    { goal_id: "saham", amount: 9000000, occurred_on: "2026-12-20" },
    { goal_id: "saham", amount: 5000000, occurred_on: "2026-12-30" },
    { goal_id: "emas", amount: 2700000, grams: 1, occurred_on: "2027-01-10" },
    { goal_id: "dana", amount: -1000000, occurred_on: "2027-02-01" },
    { goal_id: "dana", amount: 8000000, occurred_on: "2027-02-02", opening: true },
    { goal_id: "saham", amount: 7000000, occurred_on: "2028-01-02" },
  ];
  const p = targetProgress(sav, goals, entries, "2027-03-01");
  assert.equal(p.value, 36180000 + 5000000 + 2700000 - 1000000);
  assert.equal(p.remaining, 100000000 - 42880000);
});

test("tabungan tanpa titik mulai dihitung dari Rp 0 pada 1 Januari", () => {
  const t = { ...sav, start_value: 0, start_on: null };
  assert.equal(targetProgress(t, goals, [{ goal_id: "x", amount: 9000000, occurred_on: "2026-12-30" }], "2026-12-31").value, 0);
  assert.equal(targetProgress(t, goals, [{ goal_id: "x", amount: 3000000, occurred_on: "2027-01-05" }], "2027-02-01").value, 3000000);
});

test("satu tabungan tertentu: memakai nilai sekarang bila ada, kalau tidak total setoran", () => {
  const dana = { id: "t3", name: "Dana darurat 30 jt", kind: "goal", unit: "Rp", target_value: 30000000, year: 2027, goal_id: "dana" };
  const p = targetProgress(dana, goals, [], "2027-01-01");
  assert.deepEqual([p.value, p.pct, p.goalName, p.perMonth], [4000000, 13, "Dana darurat", Math.ceil(26000000 / 12)]);
  const saham = targetProgress({ ...dana, goal_id: "saham", target_value: 20000000 }, goals, [], "2027-01-01");
  assert.equal(saham.value, 10000000);
  assert.equal(targetProgress({ ...dana, goal_id: "hilang" }, goals, [], "2027-01-01").value, 0);
});

test("target lain: progres manual, satuan bebas, perlu per bulan tidak dibulatkan ke rupiah", () => {
  const buku = { id: "t4", name: "Baca buku", kind: "manual", unit: "buku", target_value: 12, year: 2027, current_value: 2 };
  const p = targetProgress(buku, goals, [], "2027-04-15");
  assert.deepEqual([p.value, p.unit, p.remaining, p.monthsLeft, p.perMonth], [2, "buku", 10, 9, 1.111]);
  assert.equal(p.behind, 1);
  assert.equal(targetProgress({ ...buku, current_value: 3 }, goals, [], "2027-04-15").behind, 0);
});

test("tercapai atau tahun lewat: sisa tidak negatif dan perlu per bulan 0 atau sisa", () => {
  const done = targetProgress({ ...gold }, goals, [{ goal_id: "emas", grams: 12, occurred_on: "2027-05-01" }], "2028-01-05");
  assert.deepEqual([done.remaining, done.done, done.perMonth], [0, true, 0]);
  const late = targetProgress(sav, goals, [], "2028-02-01");
  assert.equal(late.monthsLeft, 0);
  assert.equal(late.perMonth, late.remaining);
});

test("targetAmount: angka baku dari kolom angka dibaca desimal, teks Indonesia tetap terbaca", () => {
  assert.equal(targetAmount("1.125", "gram"), 1.125); // bukan 1125
  assert.equal(targetAmount("62.5", "buku"), 62.5);
  assert.equal(targetAmount("100000000", "Rp"), 100000000);
  assert.equal(targetAmount("20000.3", "Rp"), 20000.3); // rupiah boleh sen
  assert.equal(targetAmount("20000.456", "Rp"), 20000.46); // dibulatkan ke 2 desimal
  assert.equal(targetAmount("1.250.000", "Rp"), 1250000); // teks gaya Indonesia
  assert.equal(targetAmount("62,5", "buku"), 62.5);
  assert.equal(targetAmount("", "buku"), null);
});

test("targetUnit: emas gram, manual bebas (maks 20 huruf, kosong atau rp = Rp), lainnya Rp", async () => {
  const { targetUnit } = await import("../lib/targets.js");
  assert.equal(targetUnit("gold", "apa saja"), "gram");
  assert.equal(targetUnit("savings", "buku"), "Rp");
  assert.equal(targetUnit("goal", ""), "Rp");
  assert.equal(targetUnit("manual", " buku "), "buku");
  assert.equal(targetUnit("manual", ""), "Rp");
  assert.equal(targetUnit("manual", "RP"), "Rp");
  assert.equal(targetUnit("manual", "x".repeat(30)).length, 20);
  assert.equal(targetUnit("manual", undefined), "Rp");
});
