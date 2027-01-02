const idr = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const idrCents = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Bilangan bulat tampil apa adanya (Rp 20.000); bila ada sen, selalu dua digit (Rp 20.000,30).
export const rupiah = (n) => {
  const v = Number(n) || 0;
  return Math.abs(v - Math.round(v)) < 0.005 ? idr.format(Math.round(v)) : idrCents.format(v);
};

export const monthStart = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;

// Tanggal hari ini di WIB (bukan UTC), supaya hitung mundur dan bulan transaksi tidak meleset dini hari.
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

export const daysUntil = (isoDate) =>
  Math.round((new Date(isoDate + "T00:00:00Z") - new Date(today() + "T00:00:00Z")) / 86400000);

export const CATEGORIES = {
  expense: ["Makan", "Transport", "Tagihan", "Belanja", "Kesehatan", "Hiburan", "Pendidikan", "Keluarga", "Lainnya"],
  income: ["Gaji", "Bonus", "Usaha", "Investasi", "Lainnya"],
};

// Nama kategori buatan sendiri: spasi dirapikan, maksimal 40 huruf, dan bila sama (tanpa peduli huruf besar/kecil)
// dengan kategori yang sudah ada, pakai ejaan yang sudah ada supaya "makan" dan "Makan" tidak jadi dua budget.
export function cleanCategory(input, known = []) {
  const name = String(input ?? "").replace(/\s+/g, " ").trim().slice(0, 40).trim();
  if (!name) return "";
  return known.find((k) => k.toLowerCase() === name.toLowerCase()) ?? name;
}

// Kategori pengeluaran buatan sendiri dari daftar nama (budget dan transaksi): unik, urut abjad,
// tanpa kategori bawaan dan tanpa kategori otomatis (Cicilan, Tabungan).
export function extraExpenseCategories(names) {
  const skip = new Set([...CATEGORIES.expense, "Cicilan", "Tabungan"].map((c) => c.toLowerCase()));
  const seen = new Map();
  for (const n of names) {
    const c = String(n ?? "").trim();
    if (c && !skip.has(c.toLowerCase()) && !seen.has(c.toLowerCase())) seen.set(c.toLowerCase(), c);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, "id"));
}

// Daftar kategori untuk form transaksi: kategori sendiri ditaruh sebelum "Lainnya".
export function withExtraCategories(base, extra) {
  if (!extra.length) return base;
  const list = base.expense.filter((c) => c !== "Lainnya");
  return { ...base, expense: [...list, ...extra, "Lainnya"] };
}

// Jenis tabungan/investasi; `icon` merujuk ke components/Icon.js.
export const SAVING_KINDS = [
  { value: "dana_darurat", label: "Dana darurat", icon: "shield" },
  { value: "emas", label: "Emas", icon: "gold" },
  { value: "saham", label: "Saham", icon: "candle" },
  { value: "reksadana", label: "Reksa dana", icon: "layers" },
  { value: "deposito", label: "Deposito", icon: "lock" },
  { value: "lainnya", label: "Lainnya", icon: "spark" },
];
export const kindOf = (value) => SAVING_KINDS.find((k) => k.value === value) ?? SAVING_KINDS.at(-1);

// 6.5 -> "6,5 gram"; sampai 3 desimal.
export const gram = (n) => `${Number(n || 0).toLocaleString("id-ID", { maximumFractionDigits: 3 })} gram`;

// Ikon per kategori transaksi; nama merujuk ke components/Icon.js.
export const CATEGORY_ICON = {
  Makan: "utensils", Transport: "bus", Tagihan: "receipt", Belanja: "bag", Kesehatan: "heart",
  Hiburan: "film", Pendidikan: "book", Cicilan: "card", Keluarga: "user", Lainnya: "dots", Tabungan: "piggy",
  Gaji: "briefcase", Bonus: "gift", Usaha: "store", Investasi: "trend",
};
export const iconOf = (category) => CATEGORY_ICON[category] ?? "dots";

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
// "Hari ini", "Kemarin", selain itu "24 Des".
export function dayLabel(iso, todayIso = today()) {
  const diff = Math.round((Date.parse(`${todayIso}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 86400000);
  if (diff === 0) return "Hari ini";
  if (diff === 1) return "Kemarin";
  return `${Number(iso.slice(8, 10))} ${SHORT_MONTHS[Number(iso.slice(5, 7)) - 1]}`;
}
