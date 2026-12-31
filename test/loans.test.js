import test from "node:test";
import assert from "node:assert/strict";
import { loanStats } from "../lib/loans.js";

const loans = [{ id: "a", name: "Motor" }, { id: "b", name: "KPR" }, { id: "c", name: "Lunas" }];
const inst = (loan_id, no, amount, principal, paid) => ({
  loan_id, installment_no: no, amount, principal_part: principal, due_date: `2027-0${no}-15`, paid_on: paid ? "2026-12-01" : null,
});

test("sisa bulan, sisa tagihan, sisa pokok, dan cicilan berikutnya", () => {
  const { items, totals } = loanStats(loans, [
    inst("a", 3, 1000, 800, false), inst("a", 1, 1000, 700, true), inst("a", 2, 1000, 750, false), // sengaja tidak berurutan
    inst("b", 1, 5000, 3000, false),
    inst("c", 1, 200, 200, true),
  ]);
  const a = items[0];
  assert.equal(a.total, 3);
  assert.equal(a.paid, 1);
  assert.equal(a.remainingCount, 2);
  assert.equal(a.remainingAmount, 2000);
  assert.equal(a.remainingPrincipal, 1550);
  assert.equal(a.next.installment_no, 2);
  assert.equal(totals.activeCount, 2);
  assert.equal(totals.monthly, 1000 + 5000);
  assert.equal(totals.remainingAmount, 2000 + 5000);
});

test("pinjaman lunas tidak dihitung aktif dan tidak punya cicilan berikutnya", () => {
  const { items, totals } = loanStats(loans, [inst("c", 1, 200, 200, true)]);
  assert.equal(items[2].remainingCount, 0);
  assert.equal(items[2].next, null);
  assert.equal(totals.activeCount, 0);
  assert.equal(totals.monthly, 0);
});

test("baris tanpa pinjaman induk diabaikan, tanpa data tidak error", () => {
  assert.equal(loanStats(loans, [inst("zzz", 1, 1, 1, false)]).totals.activeCount, 0);
  assert.equal(loanStats([], []).items.length, 0);
});

import { loanProblem, LOAN_PROBLEMS } from "../lib/loans.js";

test("loanProblem: isian wajar lolos, bunga di atas kapasitas kolom ditolak", () => {
  const ok = { principal: 15000000, annual_rate: 12, tenor_months: 24 };
  assert.equal(loanProblem(ok), null);
  assert.equal(loanProblem({ ...ok, annual_rate: 0 }), null);
  assert.equal(loanProblem({ ...ok, annual_rate: 999.999 }), null);
  assert.equal(loanProblem({ ...ok, annual_rate: 1000 }), "bunga");   // numeric(6,3) overflow di database
  assert.equal(loanProblem({ ...ok, annual_rate: 1500 }), "bunga");
  assert.equal(loanProblem({ ...ok, annual_rate: -1 }), "bunga");
  assert.equal(loanProblem({ ...ok, annual_rate: NaN }), "bunga");
  assert.equal(loanProblem({ ...ok, principal: 0 }), "pokok");
  assert.equal(loanProblem({ ...ok, principal: 2e13 }), "pokok");
  assert.equal(loanProblem({ ...ok, tenor_months: 0 }), "tenor");
  assert.equal(loanProblem({ ...ok, tenor_months: 601 }), "tenor");
  assert.equal(loanProblem({ ...ok, tenor_months: 600 }), null);
  for (const code of ["pokok", "bunga", "tenor"]) assert.ok(LOAN_PROBLEMS[code]);
});

test("tanggal transaksi cicilan: bulan berjalan memakai hari ini, selain itu tanggal jatuh tempo", async () => {
  const { installmentPaymentDate } = await import("../lib/loans.js");
  assert.equal(installmentPaymentDate("2027-01-02", "2026-12-31"), "2027-01-02"); // bayar di muka
  assert.equal(installmentPaymentDate("2027-01-02", "2027-01-02"), "2027-01-02");
  assert.equal(installmentPaymentDate("2027-01-20", "2027-01-05"), "2027-01-05"); // bulan yang sama: hari ini
  assert.equal(installmentPaymentDate("2027-01-02", "2027-02-03"), "2027-01-02"); // telat: tetap bulan cicilannya
  assert.equal(installmentPaymentDate("2027-01-02T00:00:00", "2026-12-31"), "2027-01-02");
});
