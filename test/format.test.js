import test from "node:test";
import assert from "node:assert/strict";
import { dayLabel, iconOf, CATEGORIES } from "../lib/format.js";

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
