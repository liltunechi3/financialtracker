import test from "node:test";
import assert from "node:assert/strict";
import { buildAdvice } from "../lib/advice.js";

const base = () => ({
  usage: { rows: [], limit: 0, spent: 0, pct: 0 },
  s: { income: 1000, expense: 500, net: 500, savingsRate: 50, expenseChange: 0, topCategory: { label: "Makan" } },
  bills: { rows: [] }, loans: { items: [] }, runway: 4, hasEmergency: true, pending: 0, behind: [],
});
const titles = (ctx) => buildAdvice(ctx).map((a) => a.title);

test("budget jebol dan hampir habis, masalah paling atas", () => {
  const c = base();
  c.usage.rows = [
    { category: "Makan", limit: 100, spent: 150, pct: 150, remaining: -50 },
    { category: "Hiburan", limit: 100, spent: 95, pct: 95, remaining: 5 },
  ];
  const a = buildAdvice(c);
  assert.equal(a[0].tone, "bad"); assert.match(a[0].title, /Makan jebol/);
  assert.ok(a.some((x) => x.tone === "warn" && /Hiburan hampir habis/.test(x.title)));
  assert.equal(a.at(-1).tone, "good"); // rasio menabung 50%
});

test("tagihan terlambat dan dekat, cicilan dekat", () => {
  const c = base();
  c.usage.rows = [{ category: "Makan", limit: 1, spent: 0, pct: 0, remaining: 1 }];
  c.bills.rows = [{ name: "Kos", status: "late" }, { name: "BPJS", status: "soon" }, { name: "Net", status: "paid" }];
  c.loans.items = [{ loan: { name: "Motor" }, remainingCount: 3, nextDays: 2 }];
  const t = titles(c);
  assert.ok(t.includes("1 tagihan terlambat") && t.includes("1 tagihan jatuh tempo dekat") && t.includes("Cicilan segera jatuh tempo"));
});

test("defisit, rasio rendah, lonjakan pengeluaran", () => {
  const c = base();
  c.s = { ...c.s, net: -200, savingsRate: -20, expenseChange: 35 };
  assert.ok(titles(c).includes("Pengeluaran melebihi pemasukan"));
  assert.ok(titles(c).includes("Pengeluaran naik tajam"));
  c.s = { ...c.s, net: 50, savingsRate: 5, expenseChange: null };
  assert.ok(titles(c).includes("Rasio menabung rendah"));
});

test("dana darurat: tipis, sangat tipis, aman, dan belum ada", () => {
  const c = base();
  assert.ok(!titles({ ...c, runway: 4 }).some((x) => /Dana darurat/.test(x)));
  assert.ok(titles({ ...c, runway: 2 }).includes("Dana darurat tipis"));
  assert.ok(titles({ ...c, runway: 0.4 }).includes("Dana darurat sangat tipis"));
  assert.ok(titles({ ...c, runway: 7 }).includes("Dana darurat aman"));
  assert.ok(titles({ ...c, hasEmergency: false, runway: null }).includes("Belum ada dana darurat"));
  assert.ok(!titles({ ...c, runway: null }).some((x) => /Dana darurat/.test(x))); // belum ada data pengeluaran
});

test("tinjauan menunggu, tanpa budget, dan target tertinggal", () => {
  const c = { ...base(), pending: 3, behind: [{ name: "Emas 10 gram", text: "0,8 gram" }] };
  const t = titles(c);
  assert.ok(t.includes("3 transaksi menunggu tinjauan"));
  assert.ok(t.includes("Belum ada budget bulan ini"));
  assert.ok(t.includes("Target Emas 10 gram tertinggal"));
});
