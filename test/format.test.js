import test from "node:test";
import assert from "node:assert/strict";
import { dayLabel, iconOf, CATEGORIES, rupiah } from "../lib/format.js";

test("dayLabel: hari ini, kemarin, dan tanggal pendek", () => {
  assert.equal(dayLabel("2026-12-26", "2026-12-26"), "Hari ini");
  assert.equal(dayLabel("2026-12-25", "2026-12-26"), "Kemarin");
  assert.equal(dayLabel("2026-12-24", "2026-12-26"), "24 Des");
  assert.equal(dayLabel("2026-01-05", "2026-12-26"), "5 Jan");
  assert.equal(dayLabel("2026-12-31", "2027-01-01"), "Kemarin"); // lintas tahun
});

test("iconOf: kategori dikenal dan cadangan", () => {
  assert.equal(iconOf("Makan"), "utensils");
  assert.equal(iconOf("Gaji"), "briefcase");
  assert.equal(iconOf("Tidak ada"), "dots");
});

test("kategori Keluarga ada di pengeluaran dan punya ikon sendiri", () => {
  assert.ok(CATEGORIES.expense.includes("Keluarga"));
  assert.equal(iconOf("Keluarga"), "user");
  assert.ok(CATEGORIES.expense.includes("Lainnya")); // tetap ada
});

test("rupiah: bulat tanpa sen, ada sen selalu dua digit", () => {
  const nbsp = (t) => t.replace(/\u00a0/g, " ");
  assert.equal(nbsp(rupiah(20000)), "Rp 20.000");
  assert.equal(nbsp(rupiah(20000.3)), "Rp 20.000,30");
  assert.equal(nbsp(rupiah(20000.0000001)), "Rp 20.000");     // sisa floating point tidak memunculkan ,00
  assert.equal(nbsp(rupiah(0.1 + 0.2)), "Rp 0,30");
  assert.equal(nbsp(rupiah(null)), "Rp 0");
  assert.equal(nbsp(rupiah(-1500.5)), "-Rp 1.500,50");
});

test("Cicilan bukan pilihan kategori (cicilan punya halaman sendiri), tapi ikonnya tetap ada untuk data lama", () => {
  assert.ok(!CATEGORIES.expense.includes("Cicilan"));
  assert.ok(!CATEGORIES.income.includes("Cicilan"));
  assert.equal(iconOf("Cicilan"), "card");
});
