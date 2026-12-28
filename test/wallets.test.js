import test from "node:test";
import assert from "node:assert/strict";
import { groupWallets, totalBalance, withBalances, walletKind } from "../lib/wallets.js";
import { dueDateFor, dueRuns, nextRun } from "../lib/automations.js";
import { netWorth, avgMonthlyExpense, runwayMonths, assetShares } from "../lib/assets.js";

const W = [
  { id: "a", name: "BCA", kind: "bank", balance: 1000, is_default: false },
  { id: "b", name: "Dompet", kind: "cash", balance: 200, is_default: true },
  { id: "c", name: "Jago", kind: "bank", balance: 500, is_default: true },
  { id: "d", name: "GoPay", kind: "ewallet", balance: 50, is_default: false },
];

test("groupWallets: urut jenis, dompet utama dulu, total per kelompok", () => {
  const g = groupWallets(W);
  assert.deepEqual(g.map((x) => x.value), ["cash", "bank", "ewallet"]);
  assert.deepEqual(g[1].items.map((w) => w.name), ["Jago", "BCA"]);
  assert.equal(g[1].total, 1500);
  assert.equal(groupWallets([]).length, 0);
});

test("totalBalance dan withBalances", () => {
  assert.equal(totalBalance(W), 1750);
  const r = withBalances([{ id: "a", opening_balance: 5 }, { id: "z", opening_balance: 7 }], [{ id: "a", balance: "99" }]);
  assert.deepEqual(r.map((w) => w.balance), [99, 7]);
  assert.equal(walletKind("nope").value, "bank");
});

test("dueDateFor: tanggal 31 jatuh ke hari terakhir bulan pendek", () => {
  assert.equal(dueDateFor("2027-02-01", 31), "2027-02-28");
  assert.equal(dueDateFor("2028-02-01", 31), "2028-02-29");
  assert.equal(dueDateFor("2027-04-01", 31), "2027-04-30");
  assert.equal(dueDateFor("2027-01-01", 5), "2027-01-05");
});

test("dueRuns: aktif, sudah mulai, tanggal tiba, belum dibuat bulan ini", () => {
  const A = (o) => ({ id: "x", active: true, start_month: "2027-01-01", day_of_month: 5, ...o });
  const t = "2027-01-10";
  assert.equal(dueRuns([A()], [], t).length, 1);
  assert.equal(dueRuns([A()], [], t)[0].date, "2027-01-05");
  assert.equal(dueRuns([A({ day_of_month: 20 })], [], t).length, 0); // belum tiba
  assert.equal(dueRuns([A({ active: false })], [], t).length, 0);
  assert.equal(dueRuns([A({ start_month: "2027-02-01" })], [], t).length, 0); // belum mulai
  assert.equal(dueRuns([A()], [{ automation_id: "x", month: "2027-01-01" }], t).length, 0); // sudah dibuat
  assert.equal(dueRuns([A()], [{ automation_id: "x", month: "2026-12-01" }], t).length, 1); // bulan lain
});

test("nextRun: bulan ini bila belum lewat, selain itu bulan depan", () => {
  const a = { id: "x", start_month: "2027-01-01", day_of_month: 20 };
  assert.equal(nextRun(a, [], "2027-01-10"), "2027-01-20");
  assert.equal(nextRun(a, [{ automation_id: "x", month: "2027-01-01" }], "2027-01-25"), "2027-02-20");
  assert.equal(nextRun({ ...a, start_month: "2027-03-01" }, [], "2027-01-10"), "2027-03-20");
  assert.equal(nextRun({ ...a, day_of_month: 31 }, [{ automation_id: "x", month: "2027-01-01" }], "2027-01-31"), "2027-02-28");
});

test("netWorth, runway, rata-rata pengeluaran, porsi aset", () => {
  assert.deepEqual(netWorth({ wallets: 10, savings: 50, debt: 20 }), { assets: 60, debt: 20, net: 40, wallets: 10, savings: 50 });
  const months = [{ expense: 0 }, { expense: 100 }, { expense: 200 }, { expense: 300 }, { expense: 400 }];
  assert.equal(avgMonthlyExpense(months), 300); // tiga terakhir yang berisi
  assert.equal(avgMonthlyExpense([{ expense: 0 }]), 0);
  assert.equal(runwayMonths(1000, 300), 3.3);
  assert.equal(runwayMonths(1000, 0), null);
  assert.equal(runwayMonths(-5, 100), 0);
  assert.deepEqual(assetShares({ wallets: 25, savings: 75 }).map((x) => x.share), [25, 75]);
  assert.deepEqual(assetShares({ wallets: 0, savings: 0 }), []);
});
