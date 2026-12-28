import test from "node:test";
import assert from "node:assert/strict";
import { dueDateFor, dueRuns, nextRun } from "../lib/automations.js";
import { netWorth, avgMonthlyExpense, runwayMonths, assetShares } from "../lib/assets.js";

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
  assert.deepEqual(netWorth({ savings: 50, debt: 20 }), { assets: 50, debt: 20, net: 30, savings: 50 });
  assert.equal(netWorth({ savings: 10, debt: 25 }).net, -15);
  const months = [{ expense: 0 }, { expense: 100 }, { expense: 200 }, { expense: 300 }, { expense: 400 }];
  assert.equal(avgMonthlyExpense(months), 300); // tiga terakhir yang berisi
  assert.equal(avgMonthlyExpense([{ expense: 0 }]), 0);
  assert.equal(runwayMonths(1000, 300), 3.3);
  assert.equal(runwayMonths(1000, 0), null);
  assert.equal(runwayMonths(-5, 100), 0);
  const sh = assetShares([{ label: "Emas", value: 25 }, { label: "Saham", value: 50 }, { label: "Emas", value: 25 }, { label: "Kosong", value: 0 }]);
  assert.deepEqual(sh.map((x) => [x.label, x.value, x.share]), [["Emas", 50, 50], ["Saham", 50, 50]]);
  assert.deepEqual(assetShares([{ label: "A", value: 0 }]), []);
});
