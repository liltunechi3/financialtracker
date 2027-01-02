import test from "node:test";
import assert from "node:assert/strict";
import {
  summarize, lastMonths, parseMonth, shiftMonth, keyOf, monthRange, rangeLabel, budgetUsage, savingsSummary, savingValue,
  dailyTotals, calendarCells, monthProgress, paceOf, incomeBySource,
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

test("summarize: kategori pemasukan bulan ini diurutkan dengan porsinya", () => {
  const s = summarize([
    { type: "income", amount: 800, category: "Gaji", occurred_on: "2026-10-01" },
    { type: "income", amount: 200, category: "Bonus", occurred_on: "2026-10-05" },
    { type: "income", amount: 999, category: "Gaji", occurred_on: "2026-09-01" }, // bulan lain
  ], now);
  assert.deepEqual(s.incomeCategories.map((c) => [c.label, c.value, c.share]), [["Gaji", 800, 80], ["Bonus", 200, 20]]);
});

test("dailyTotals: menjumlah per hari dan hanya bulan terpilih", () => {
  const d = dailyTotals([
    { type: "expense", amount: 10, occurred_on: "2026-10-02" },
    { type: "expense", amount: 5, occurred_on: "2026-10-02" },
    { type: "income", amount: 100, occurred_on: "2026-10-02" },
    { type: "expense", amount: 7, occurred_on: "2026-09-30" },
  ], new Date(2026, 9, 1));
  assert.deepEqual(d, { "2026-10-02": { income: 100, expense: 15 } });
});

test("calendarCells: minggu mulai Senin, sel kosong di depan, hari ini dan masa depan", () => {
  // 1 Okt 2026 = Kamis -> 3 sel kosong (Sen, Sel, Rab)
  const ref = new Date(2026, 9, 1);
  const cells = calendarCells(ref, { "2026-10-02": { income: 0, expense: 50 }, "2026-10-03": { income: 0, expense: 100 } }, "2026-10-19");
  assert.equal(cells.length, 3 + 31);
  assert.deepEqual(cells.slice(0, 3), [null, null, null]);
  const d = (n) => cells[2 + n];
  assert.equal(d(1).day, 1);
  assert.equal(d(3).heat, 1);
  assert.equal(d(2).heat, 0.5);
  assert.equal(d(19).today, true);
  assert.equal(d(18).future, false);
  assert.equal(d(20).future, true);
});

test("calendarCells: bulan yang diawali Senin tidak punya sel kosong", () => {
  // 1 Jun 2026 = Senin
  assert.equal(calendarCells(new Date(2026, 5, 1), {}, "2026-06-10")[0].day, 1);
});

test("monthProgress: bulan berjalan, lalu, dan depan", () => {
  const ref = (y, m) => new Date(y, m, 1);
  assert.deepEqual(monthProgress(ref(2026, 11), "2026-12-26"), { day: 26, days: 31, left: 5, current: true });
  assert.deepEqual(monthProgress(ref(2026, 10), "2026-12-26"), { day: 30, days: 30, left: 0, current: false });
  assert.deepEqual(monthProgress(ref(2027, 0), "2026-12-26"), { day: 0, days: 31, left: 31, current: false });
});

test("paceOf: aman, terlalu cepat, dan lewat batas", () => {
  assert.equal(paceOf(40, 50).tone, "ok");
  assert.equal(paceOf(70, 50).tone, "near");
  assert.equal(paceOf(30, 5).tone, "ok"); // di bawah 50% tidak dianggap terlalu cepat
  assert.equal(paceOf(101, 100).tone, "over");
  assert.equal(paceOf(95, 90).label, "Hampir habis");
});

test("summarize: transaksi menabung mengurangi sisa tapi bukan pengeluaran", () => {
  const s = summarize([
    { type: "income", amount: 1000, category: "Gaji", occurred_on: "2026-10-01" },
    { type: "expense", amount: 300, category: "Makan", occurred_on: "2026-10-02" },
    { type: "saving", amount: 200, category: "Tabungan", occurred_on: "2026-10-03" },
    { type: "saving", amount: 999, category: "Tabungan", occurred_on: "2026-09-03" }, // bulan lalu
  ], now);
  assert.equal(s.expense, 300);
  assert.equal(s.saved, 200);
  assert.equal(s.net, 700);   // selisih pemasukan - pengeluaran
  assert.equal(s.left, 500);  // sisa setelah menabung
  assert.deepEqual(s.categories.map((c) => c.label), ["Makan"]); // Tabungan bukan kategori pengeluaran
  const d = dailyTotals([{ type: "saving", amount: 50, occurred_on: "2026-10-03" }], new Date(2026, 9, 1));
  assert.deepEqual(d, {}); // tidak mewarnai kalender pengeluaran
});

test("incomeBySource: total, porsi, nilai per bulan, dan berapa bulan kategori muncul", () => {
  const r = incomeBySource([
    { type: "income", amount: 8000, category: "Gaji", occurred_on: "2026-08-01" },
    { type: "income", amount: 8000, category: "Gaji", occurred_on: "2026-09-01" },
    { type: "income", amount: 8000, category: "Gaji", occurred_on: "2026-10-01" },
    { type: "income", amount: 2000, category: "Usaha", occurred_on: "2026-09-20" },
    { type: "income", amount: 1000, category: "Usaha", occurred_on: "2026-09-25" },
    { type: "expense", amount: 5000, category: "Makan", occurred_on: "2026-10-02" }, // bukan pemasukan
    { type: "saving", amount: 700, category: "Tabungan", occurred_on: "2026-10-03" }, // bukan pemasukan
    { type: "income", amount: 999, category: "Gaji", occurred_on: "2026-03-01" },     // di luar 6 bulan
  ], now);
  assert.deepEqual(r.months.map((m) => m.key), ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"]);
  assert.deepEqual(r.rows.map((x) => x.label), ["Gaji", "Usaha"]); // terbesar dulu
  assert.equal(r.total, 27000);
  assert.equal(r.rows[0].total, 24000);
  assert.equal(r.rows[0].share, 89);
  assert.deepEqual(r.rows[0].cells, [0, 0, 0, 8000, 8000, 8000]);
  assert.deepEqual(r.rows[1].cells, [0, 0, 0, 0, 3000, 0]); // dua pemasukan sebulan dijumlah
  assert.equal(r.rows[0].active, 3);
  assert.equal(r.rows[1].active, 1);
  assert.equal(r.span, 3);   // dihitung sejak Agustus, bulan pertama yang punya pemasukan
  assert.equal(r.max, 8000);
});

test("incomeBySource: tanpa pemasukan tidak error", () => {
  const r = incomeBySource([{ type: "expense", amount: 10, category: "Makan", occurred_on: "2026-10-02" }], now);
  assert.deepEqual(r.rows, []);
  assert.equal(r.total, 0);
  assert.equal(r.span, 0);
  assert.equal(r.max, 0);
  assert.equal(incomeBySource([], now).rows.length, 0);
});
