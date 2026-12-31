import test from "node:test";
import assert from "node:assert/strict";
import { groupSources, totalBalance, withBalances, sourceKind, netFlow } from "../lib/sources.js";

const W = [
  { id: "a", name: "BCA", kind: "bank", balance: 1000, is_default: false },
  { id: "b", name: "Tunai", kind: "cash", balance: 200, is_default: true },
  { id: "c", name: "Jago", kind: "bank", balance: 500, is_default: true },
  { id: "d", name: "GoPay", kind: "ewallet", balance: 50, is_default: false },
];

test("groupSources: urut jenis, sumber utama dulu, total per kelompok", () => {
  const g = groupSources(W);
  assert.deepEqual(g.map((x) => x.value), ["cash", "bank", "ewallet"]);
  assert.deepEqual(g[1].items.map((w) => w.name), ["Jago", "BCA"]);
  assert.equal(g[1].total, 1500);
  assert.equal(groupSources([]).length, 0);
});

test("totalBalance dan withBalances", () => {
  assert.equal(totalBalance(W), 1750);
  const r = withBalances([{ id: "a", opening_balance: 5 }, { id: "z", opening_balance: 7 }], [{ id: "a", balance: "99" }]);
  assert.deepEqual(r.map((w) => w.balance), [99, 7]); // tanpa baris saldo: pakai saldo awal
  assert.equal(sourceKind("nope").value, "bank");
});

test("netFlow: arus transaksi tanpa sumber sampai hari ini, hanya yang posted", () => {
  const rows = [
    { type: "income", amount: "9400000.00", occurred_on: "2026-12-01", status: "posted" },
    { type: "expense", amount: 1350000, occurred_on: "2026-12-05", status: "posted" },
    { type: "saving", amount: 500000, occurred_on: "2026-12-06", status: "posted" },
    { type: "expense", amount: 100, occurred_on: "2027-01-02", status: "posted" }, // belum terjadi
    { type: "expense", amount: 200, occurred_on: "2026-12-07", status: "pending" }, // belum disetujui
  ];
  assert.equal(netFlow(rows, "2026-12-31"), 7550000);
  assert.equal(netFlow([], "2026-12-31"), 0);
});
