import test from "node:test";
import assert from "node:assert/strict";
import {
  summarize, lastMonths, parseMonth, shiftMonth, keyOf, monthRange, rangeLabel, budgetUsage, savingsSummary, savingValue,
} from "../lib/dashboard.js";

const now = new Date(2026, 9, 19); // 19 Okt 2026

test("lastMonths: 6 bulan berakhir di bulan ini, lintas tahun benar", () => {
  const m = lastMonths(new Date(2026, 1, 10));
  assert.deepEqual(m.map((x) => x.key), ["2025-09", "2025-10", "2025-11", "2025-12", "2026-01", "2026-02"]);
});

test("summarize: total bulan ini, perubahan vs bulan lalu, ranking kategori", () => {
  const s = summarize([
    { type: "income", amount: 1000, category: "Gaji", occurred_on: "2026-09-25" },
    { type: "expense", amount: 400, category: "Makan", occurred_on: "2026-09-26" },
    { type: "income", amount: 1500, category: "Gaji", occurred_on: "2026-10-01" },
    { type: "expense", amount: 300, category: "Makan", occurred_on: "2026-10-02" },
    { type: "expense", amount: 100, category: "Hiburan", occurred_on: "2026-10-03" },
    { type: "expense", amount: 999, category: "Makan", occurred_on: "2025-01-01" }, // di luar jendela
  ], now);
  assert.equal(s.income, 1500);
  assert.equal(s.expense, 400);
  assert.equal(s.net, 1100);
  assert.equal(s.incomeChange, 50);
  assert.equal(s.expenseChange, 0);
  assert.equal(s.savingsRate, 73);
  assert.deepEqual(s.categories, [
    { label: "Makan", value: 300, share: 75 },
    { label: "Hiburan", value: 100, share: 25 },
  ]);
  assert.equal(s.topCategory.label, "Makan");
});

test("summarize: tanpa data tidak error", () => {
  const s = summarize([], now);
  assert.equal(s.income, 0);
  assert.equal(s.incomeChange, null);
  assert.equal(s.savingsRate, 0);
  assert.equal(s.topCategory, null);
});

test("parseMonth: valid, tidak valid, dan default", () => {
  assert.equal(keyOf(parseMonth("2026-11")), "2026-11");
  assert.equal(keyOf(parseMonth("2026-13", now)), "2026-10");
  assert.equal(keyOf(parseMonth("abc", now)), "2026-10");
  assert.equal(keyOf(parseMonth(undefined, now)), "2026-10");
});

test("shiftMonth, monthRange, dan rangeLabel lintas tahun", () => {
  assert.equal(keyOf(shiftMonth(parseMonth("2026-12"), 1)), "2027-01");
  assert.equal(keyOf(shiftMonth(parseMonth("2026-01"), -1)), "2025-12");
  assert.deepEqual(monthRange(parseMonth("2026-12")), { from: "2026-12-01", to: "2027-01-01" });
  assert.equal(rangeLabel(parseMonth("2026-12")), "1 Des 2026 – 31 Des 2026");
  assert.equal(rangeLabel(parseMonth("2028-02")), "1 Feb 2028 – 29 Feb 2028");
});

test("summarize memakai bulan terpilih sebagai bulan akhir", () => {
  const s = summarize([
    { type: "income", amount: 700, category: "Gaji", occurred_on: "2026-11-02" },
    { type: "expense", amount: 200, category: "Makan", occurred_on: "2026-11-03" },
  ], parseMonth("2026-11"));
  assert.equal(s.months.at(-1).key, "2026-11");
  assert.equal(s.income, 700);
  assert.equal(s.expense, 200);
});

test("budgetUsage: status, sisa, total, dan pengeluaran tanpa budget", () => {
  const categories = [
    { label: "Makan", value: 900, share: 60 },
    { label: "Hiburan", value: 450, share: 30 },
    { label: "Transport", value: 150, share: 10 },
  ];
  const u = budgetUsage([
    { id: 1, category: "Makan", monthly_limit: 1000 },
    { id: 2, category: "Hiburan", monthly_limit: 400 },
    { id: 3, category: "Belanja", monthly_limit: 500 },
  ], categories);
  assert.deepEqual(u.rows.map((r) => [r.category, r.pct, r.status]), [
    ["Hiburan", 113, "over"], ["Makan", 90, "near"], ["Belanja", 0, "ok"],
  ]);
  assert.equal(u.rows.find((r) => r.category === "Makan").remaining, 100);
  assert.equal(u.rows.find((r) => r.category === "Hiburan").remaining, -50);
  assert.equal(u.limit, 1900);
  assert.equal(u.spent, 1350);
  assert.equal(u.pct, 71);
  assert.deepEqual(u.unbudgeted.map((c) => c.label), ["Transport"]);
});

test("budgetUsage: tanpa budget tidak error", () => {
  const u = budgetUsage([], [{ label: "Makan", value: 10, share: 100 }]);
  assert.equal(u.pct, 0);
  assert.equal(u.rows.length, 0);
  assert.equal(u.unbudgeted.length, 1);
});

test("savingsSummary: nilai sekarang menggantikan setoran bila diisi, untung/rugi hanya dari yang dilacak", () => {
  const goals = [
    { saved_amount: 5000, current_value: null },   // dana darurat: pakai setoran
    { saved_amount: 2000, current_value: 2600 },   // emas naik
    { saved_amount: 1000, current_value: 800 },    // saham turun
  ];
  assert.equal(savingValue(goals[0]), 5000);
  const s = savingsSummary(goals, [{ amount: 300 }, { amount: -100 }]);
  assert.equal(s.value, 5000 + 2600 + 800);
  assert.equal(s.deposited, 8000);
  assert.equal(s.gain, 600 - 200);
  assert.equal(s.monthNet, 200);
});

test("savingsSummary: tanpa aset yang dilacak, gain null", () => {
  assert.equal(savingsSummary([{ saved_amount: 100, current_value: null }]).gain, null);
  assert.equal(savingsSummary([]).value, 0);
});
