import test from "node:test";
import assert from "node:assert/strict";
import { formatNumber, numberToDisplay, caretAfter, countSig, round2 } from "../lib/numfmt.js";

test("ribuan otomatis: 10000000 -> 10.000.000", () => {
  assert.deepEqual(formatNumber("10000000"), { display: "10.000.000", raw: "10000000" });
  assert.deepEqual(formatNumber("1000"), { display: "1.000", raw: "1000" });
  assert.deepEqual(formatNumber("999"), { display: "999", raw: "999" });
  assert.deepEqual(formatNumber(""), { display: "", raw: "" });
});

test("diformat ulang tidak berubah saat ditambah angka", () => {
  assert.equal(formatNumber("10.000.0000").display, "100.000.000");
  assert.equal(formatNumber("10.00").display, "1.000");
});

test("desimal gaya Indonesia: 20.000,30 -> raw 20000.3", () => {
  assert.deepEqual(formatNumber("20000,30", 3), { display: "20.000,30", raw: "20000.3" });
  assert.deepEqual(formatNumber("0,5", 3), { display: "0,5", raw: "0.5" });
  assert.deepEqual(formatNumber(",5", 3), { display: "0,5", raw: "0.5" });
  assert.deepEqual(formatNumber("12,", 3), { display: "12,", raw: "12" });
  assert.equal(formatNumber("1,1259", 3).display, "1,125"); // dibatasi 3 desimal
  assert.equal(formatNumber("1,2,3", 3).display, "1,23");  // koma kedua diabaikan
});

test("bilangan bulat: koma dan huruf diabaikan, nol di depan dibuang", () => {
  assert.deepEqual(formatNumber("20.000,30", 0), { display: "2.000.030", raw: "2000030" }); // koma diabaikan, angka bersambung
  assert.equal(formatNumber("abc12x").display, "12");
  assert.equal(formatNumber("007").display, "7");
  assert.equal(formatNumber("0").display, "0");
});

test("minus hanya bila diizinkan", () => {
  assert.deepEqual(formatNumber("-50000", 0, true), { display: "-50.000", raw: "-50000" });
  assert.equal(formatNumber("-50000", 0, false).display, "50.000");
  assert.equal(formatNumber("-", 0, true).display, "-");
});

test("numberToDisplay: nilai awal dari database", () => {
  assert.deepEqual(numberToDisplay(1250000), { display: "1.250.000", raw: "1250000" });
  assert.deepEqual(numberToDisplay("12.5", 3), { display: "12,5", raw: "12.5" });
  assert.deepEqual(numberToDisplay(null), { display: "", raw: "" });
  assert.deepEqual(numberToDisplay(""), { display: "", raw: "" });
});

test("posisi kursor mengikuti angka, bukan titik", () => {
  const { display } = formatNumber("1234567"); // 1.234.567
  assert.equal(caretAfter(display, 0), 0);
  assert.equal(caretAfter(display, 1), 1);
  assert.equal(caretAfter(display, 4), 5); // setelah "1.234"
  assert.equal(caretAfter(display, 99), display.length);
  assert.equal(countSig("1.2,3", 3), 4);
  assert.equal(countSig("1.2,3", 0), 3);
});

test("round2: sen dibulatkan ke 2 desimal tanpa selisih floating point", () => {
  assert.equal(round2(20000.3), 20000.3);
  assert.equal(round2(0.1 + 0.2), 0.3);
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(10000000), 10000000);
  assert.equal(round2(Number("20000.456")), 20000.46);
});

test("nominal rupiah dengan sen: 20000,30 tampil 20.000,30 dan terkirim 20000.3", () => {
  assert.deepEqual(formatNumber("20000,30", 2), { display: "20.000,30", raw: "20000.3" });
  assert.deepEqual(formatNumber("20000,305", 2), { display: "20.000,30", raw: "20000.3" });
  assert.deepEqual(formatNumber("10000000", 2), { display: "10.000.000", raw: "10000000" });
});

test("batas digit sebelum koma: angka terlalu panjang dipotong, bukan membuat database error", () => {
  // rupiah: 13 digit, gram: 7 digit, bunga: 3 digit
  assert.equal(formatNumber("12345678901234567", 2).raw, "1234567890123");
  assert.equal(formatNumber("12345678901234567", 2).display, "1.234.567.890.123");
  assert.equal(formatNumber("123456789", 3, false, 7).raw, "1234567");
  assert.equal(formatNumber("1234,56", 3, false, 3).raw, "123.56"); // digit ke-4 dibuang, desimal tetap masuk
  assert.equal(formatNumber("1500", 3, false, 3).raw, "150");
  // sesudah koma tidak terpengaruh, dan angka di batas masih utuh
  assert.equal(formatNumber("1234567,891", 3, false, 7).raw, "1234567.891");
  assert.equal(formatNumber("0000000012", 0).raw, "12");     // nol di depan tidak menghabiskan jatah digit
  assert.deepEqual(numberToDisplay(20000.3, 2), { display: "20.000,3", raw: "20000.3" });
});
