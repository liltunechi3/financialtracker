import test from "node:test";
import assert from "node:assert/strict";
import { parseGrams, monthsLeft, targetProgress } from "../lib/targets.js";

const goals = [
  { id: "emas", kind: "emas", saved_amount: 17180000, current_value: null },
  { id: "saham", kind: "saham", saved_amount: 23000000, current_value: 10000000 },
  { id: "cash", kind: "lainnya", saved_amount: 1500000, current_value: null },
];
const target = { year: 2027, gold_grams: 10, savings_amount: 100000000 };

test("parseGrams: koma dan titik, serta input tidak valid", () => {
  assert.equal(parseGrams("6,5"), 6.5);
  assert.equal(parseGrams("0.83"), 0.83);
  assert.equal(parseGrams(" 1 "), 1);
  assert.equal(parseGrams("0"), null);
  assert.equal(parseGrams("abc"), null);
  assert.equal(parseGrams(""), null);
  assert.equal(parseGrams(undefined), null);
});

test("monthsLeft: sebelum, selama, dan sesudah tahun target", () => {
  assert.equal(monthsLeft(2027, "2026-12-25"), 12);
  assert.equal(monthsLeft(2027, "2027-01-01"), 12);
  assert.equal(monthsLeft(2027, "2027-12-31"), 1);
  assert.equal(monthsLeft(2027, "2028-01-01"), 0);
});

test("sebelum tahun target: emas 0 gram, perlu 0,833 gram per bulan, total tabungan = nilai sekarang", () => {
  const p = targetProgress(target, goals, [], "2026-12-25");
  assert.equal(p.started, false);
  assert.deepEqual([p.gold.bought, p.gold.remaining, p.gold.pct, p.gold.behind], [0, 10, 0, 0]);
  assert.equal(p.gold.perMonth, 0.833);
  assert.equal(p.savings.value, 17180000 + 10000000 + 1500000);
  assert.equal(p.savings.remaining, 71320000);
  assert.equal(p.savings.pct, 29);
  assert.equal(p.savings.perMonth, Math.ceil(71320000 / 12));
});

test("emas hanya menghitung pembelian bersih di tahun target pada tabungan emas", () => {
  const entries = [
    { goal_id: "emas", grams: 1, occurred_on: "2027-01-10" },
    { goal_id: "emas", grams: 0.5, occurred_on: "2027-02-10" },
    { goal_id: "emas", grams: -0.5, occurred_on: "2027-03-01" },   // jual
    { goal_id: "emas", grams: 2, occurred_on: "2026-11-01" },      // tahun lain, diabaikan
    { goal_id: "saham", grams: 5, occurred_on: "2027-02-01" },     // bukan emas, diabaikan
    { goal_id: "emas", grams: null, occurred_on: "2027-02-02" },   // tanpa gram, diabaikan
  ];
  const p = targetProgress(target, goals, entries, "2027-03-15");
  assert.equal(p.gold.bought, 1);
  assert.equal(p.gold.remaining, 9);
  assert.equal(p.gold.pct, 10);
  assert.equal(p.monthsLeft, 10);
  assert.equal(p.gold.perMonth, 0.9);
});

test("status di jalur vs tertinggal memakai bulan yang sudah penuh berlalu", () => {
  const e = (g) => [{ goal_id: "emas", grams: g, occurred_on: "2027-04-02" }];
  // 15 April: 3 bulan penuh berlalu -> rencana 2,5 gram
  assert.equal(targetProgress(target, goals, e(3), "2027-04-15").gold.behind, 0);
  assert.equal(targetProgress(target, goals, e(2), "2027-04-15").gold.behind, 0.5);
});

test("target tercapai atau tahun lewat: sisa tidak negatif", () => {
  const rich = [{ id: "e", kind: "emas", saved_amount: 150000000, current_value: null }];
  const p = targetProgress(target, rich, [{ goal_id: "e", grams: 12, occurred_on: "2027-05-01" }], "2028-01-05");
  assert.equal(p.gold.remaining, 0);
  assert.equal(p.savings.remaining, 0);
  assert.equal(p.gold.perMonth, 0);
  assert.equal(p.savings.perMonth, 0);
});

test("target hanya emas atau hanya tabungan", () => {
  assert.equal(targetProgress({ year: 2027, gold_grams: 10, savings_amount: null }, goals, [], "2027-01-01").savings, null);
  assert.equal(targetProgress({ year: 2027, gold_grams: null, savings_amount: 5 }, goals, [], "2027-01-01").gold, null);
});
