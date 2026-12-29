// Format angka saat mengetik, gaya Indonesia: titik untuk ribuan, koma untuk desimal ("20.000,3").
// Tanpa import, supaya bisa dites langsung dengan node.

const isDigit = (c) => c >= "0" && c <= "9";

// Teks yang diketik -> { display: yang tampil di kolom, raw: angka baku untuk dikirim ("20000.3") }.
// decimals: jumlah digit desimal yang boleh (0 = bilangan bulat, koma diabaikan).
// negative: izinkan tanda minus di depan.
// maxInt: paling banyak digit sebelum koma (kolom database punya batas; di luar itu penyimpanan gagal dengan error).
export const MAX_INT_DIGITS = 13;
export function formatNumber(text, decimals = 0, negative = false, maxInt = MAX_INT_DIGITS) {
  const s = String(text ?? "");
  let int = "", dec = "", comma = false;
  const minus = negative && s.trim().startsWith("-");
  for (const ch of s) {
    if (isDigit(ch)) { if (comma) { if (dec.length < decimals) dec += ch; } else if (int.replace(/^0+/, "").length < maxInt) int += ch; }
    else if (ch === "," && decimals > 0 && !comma) comma = true;
  }
  int = int.replace(/^0+(?=\d)/, "");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const sign = minus ? "-" : "";
  const display = int === "" && !comma ? sign : `${sign}${grouped || "0"}${comma ? `,${dec}` : ""}`;
  const dec2 = dec.replace(/0+$/, ""); // 20000,30 -> 20000.3
  const raw = int === "" && !comma ? "" : `${sign}${int || "0"}${dec2 ? `.${dec2}` : ""}`;
  return { display, raw };
}

// Nilai awal (angka, "1234.5", atau kosong) -> tampilan.
export function numberToDisplay(value, decimals = 0, negative = false, maxInt = MAX_INT_DIGITS) {
  if (value === null || value === undefined || value === "") return { display: "", raw: "" };
  const n = Number(value);
  if (!Number.isFinite(n)) return { display: "", raw: "" };
  return formatNumber(String(n).replace(".", ","), decimals, negative, maxInt);
}

// Posisi kursor setelah memformat ulang: tempatkan setelah `sig` karakter bermakna (angka atau koma).
export function caretAfter(display, sig) {
  if (sig <= 0) return display.startsWith("-") ? 1 : 0;
  let seen = 0;
  for (let i = 0; i < display.length; i++) {
    if (isDigit(display[i]) || display[i] === ",") { seen++; if (seen === sig) return i + 1; }
  }
  return display.length;
}

export const countSig = (text, decimals = 0) =>
  [...String(text)].filter((c) => isDigit(c) || (decimals > 0 && c === ",")).length;

// Pembulatan ke sen (2 desimal), dipakai untuk semua nominal rupiah sebelum disimpan atau dijumlahkan.
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
