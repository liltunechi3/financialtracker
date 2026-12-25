import test from "node:test";
import assert from "node:assert/strict";
import { dueDateIn, paymentDate, billsForMonth } from "../lib/bills.js";
import { parseMonth } from "../lib/dashboard.js";

const jan = parseMonth("2027-01");
const bill = (id, name, due_day, amount = 100000, start_month = "2027-01-01") => ({ id, name, category: "Tagihan", due_day, amount, start_month });

test("dueDateIn: tanggal 31 jatuh ke hari terakhir bulan pendek, termasuk Februari kabisat", () => {
  assert.equal(dueDateIn(2027, 0, 9), "2027-01-09");
  assert.equal(dueDateIn(2027, 3, 31), "2027-04-30");
  assert.equal(dueDateIn(2027, 1, 31), "2027-02-28");
  assert.equal(dueDateIn(2028, 1, 30), "2028-02-29");
});

test("billsForMonth: status lunas, terlambat, segera, dan akan datang, terurut belum bayar dulu", () => {
  const bills = [bill("a", "Kos", 9, 1000000), bill("b", "BPJS", 9, 105000), bill("c", "Internet", 2), bill("d", "Listrik", 20), bill("e", "Air", 1)];
  const payments = [{ bill_id: "b", month: "2027-01-01", amount: 105000, paid_on: "2027-01-08" }];
  const r = billsForMonth(bills, payments, jan, "2027-01-07");
  const by = Object.fromEntries(r.rows.map((x) => [x.name, x]));
  assert.equal(by.Air.status, "late");      // 1 Jan sudah lewat
  assert.equal(by.Internet.status, "late"); // 2 Jan sudah lewat
  assert.equal(by.Kos.status, "soon");      // 2 hari lagi
  assert.equal(by.Kos.days, 2);
  assert.equal(by.Listrik.status, "upcoming");
  assert.equal(by.BPJS.status, "paid");
  assert.equal(by.BPJS.paidOn, "2027-01-08");
  assert.deepEqual(r.rows.map((x) => x.name), ["Air", "Internet", "Kos", "Listrik", "BPJS"]); // belum bayar urut tanggal, lunas di akhir
  assert.equal(r.total, 1000000 + 105000 + 100000 * 3);
  assert.equal(r.paid, 105000);
  assert.equal(r.remaining, r.total - 105000);
  assert.equal(r.unpaidCount, 4);
});

test("billsForMonth: tagihan baru tidak muncul di bulan sebelum start_month", () => {
  const bills = [bill("a", "Kos", 9, 1000000, "2027-01-01")];
  assert.equal(billsForMonth(bills, [], parseMonth("2026-12"), "2026-12-25").rows.length, 0);
  assert.equal(billsForMonth(bills, [], parseMonth("2027-02"), "2026-12-25").rows.length, 1);
});

test("billsForMonth: pembayaran bulan lain tidak melunasi bulan ini; jumlah yang dibayar dipakai bila berbeda", () => {
  const bills = [bill("a", "Kos", 9, 1000000)];
  const pay = [{ bill_id: "a", month: "2027-01-01", amount: 900000, paid_on: "2027-01-02" }];
  assert.equal(billsForMonth(bills, pay, parseMonth("2027-02"), "2027-02-01").rows[0].status, "upcoming");
  const jan_ = billsForMonth(bills, pay, jan, "2027-01-02");
  assert.equal(jan_.rows[0].amount, 900000);
  assert.equal(jan_.paid, 900000);
});

test("billsForMonth: tanpa tagihan tidak error", () => {
  const r = billsForMonth([], [], jan, "2027-01-01");
  assert.deepEqual([r.rows.length, r.total, r.remaining, r.unpaidCount], [0, 0, 0, 0]);
});

test("paymentDate: bulan berjalan pakai hari ini; bulan lain pakai tanggal jatuh tempo bulan itu", () => {
  assert.equal(paymentDate(jan, 9, "2027-01-12"), "2027-01-12");
  assert.equal(paymentDate(jan, 9, "2026-12-26"), "2027-01-09"); // bayar di muka tetap masuk Januari
  assert.equal(paymentDate(parseMonth("2026-12"), 31, "2027-01-03"), "2026-12-31"); // bayar telat tetap masuk Desember
});
