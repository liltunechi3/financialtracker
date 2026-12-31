import test from "node:test";
import assert from "node:assert/strict";
import { payOptions } from "../lib/payables.js";

const ref = new Date(2027, 0, 1); // Januari 2027
const bills = [
  { id: "b1", name: "Kos", amount: 1000000, category: "Tagihan", due_day: 9, start_month: "2026-12-01" },
  { id: "b2", name: "BPJS", amount: 105000, category: "Kesehatan", due_day: 9, start_month: "2026-12-01" },
  { id: "b3", name: "Baru", amount: 50000, category: "Lainnya", due_day: 5, start_month: "2027-03-01" }, // belum mulai
];
const loans = [{ id: "l1", name: "Motor" }, { id: "l2", name: "Lunas" }];
const installments = [
  { id: "i2", loan_id: "l1", installment_no: 2, due_date: "2027-02-02", amount: 1350000, principal_part: 1200000, paid_on: null },
  { id: "i1", loan_id: "l1", installment_no: 1, due_date: "2027-01-02", amount: 1350000, principal_part: 1200000, paid_on: null },
  { id: "x1", loan_id: "l2", installment_no: 1, due_date: "2026-12-02", amount: 500000, principal_part: 500000, paid_on: "2026-12-02" },
];

test("tagihan: hanya yang sudah mulai dan belum dibayar di bulan itu", () => {
  const o = payOptions({ bills, payments: [{ bill_id: "b1", month: "2027-01-01", amount: 1000000, paid_on: "2027-01-09" }], loans, installments, ref, todayIso: "2027-01-03" });
  assert.deepEqual(o.bills.map((b) => b.id), ["b2"]);
  assert.deepEqual(o.bills[0], { id: "b2", name: "BPJS", category: "Kesehatan", amount: 105000, dueDay: 9, dueDate: "2027-01-09" });
});

test("tagihan: semua belum dibayar muncul, berurutan menurut jatuh tempo lalu nama", () => {
  const o = payOptions({ bills, payments: [], loans: [], installments: [], ref, todayIso: "2027-01-03" });
  assert.deepEqual(o.bills.map((b) => b.name), ["BPJS", "Kos"]);
});

test("cicilan: angsuran belum lunas dengan nomor terkecil, pinjaman lunas tidak muncul", () => {
  const o = payOptions({ bills: [], payments: [], loans, installments, ref, todayIso: "2027-01-03" });
  assert.equal(o.installments.length, 1);
  assert.deepEqual(o.installments[0], { id: "i1", name: "Motor", number: 1, total: 2, amount: 1350000, dueDate: "2027-01-02" });
});

test("tidak ada data: kedua daftar kosong", () => {
  assert.deepEqual(payOptions({ bills: [], payments: [], loans: [], installments: [], ref, todayIso: "2027-01-03" }), { bills: [], installments: [] });
});
