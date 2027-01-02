const round3 = (n) => Math.round(n * 1000) / 1000;

export const TARGET_KINDS = [
  { value: "gold", label: "Emas (gram)" },
  { value: "savings", label: "Total tabungan & investasi" },
  { value: "goal", label: "Satu tabungan tertentu" },
  { value: "manual", label: "Target lain (isi progres sendiri)" },
];

// "6,5" (gaya Indonesia) dan "6.5" sama-sama dibaca 6.5. Hasil <= 0 atau bukan angka -> null.
// Satuan target menurut jenisnya: emas selalu gram, target lain (manual) memakai tulisan bebas (maks 20 huruf,
// kosong atau "rp" = Rp), selain itu Rp.
export function targetUnit(kind, raw) {
  if (kind === "gold") return "gram";
  if (kind !== "manual") return "Rp";
  const unit = String(raw ?? "").trim().slice(0, 20).trim() || "Rp";
  return unit.toLowerCase() === "rp" ? "Rp" : unit;
}

export function parseGrams(raw) {
  const n = Number(String(raw ?? "").trim().replace(",", ".").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? round3(n) : null;
}

// Angka biasa dengan desimal gaya Indonesia: "62,5" -> 62.5, "1.250.000" -> 1250000, "1.234,5" -> 1234.5, "3.5" -> 3.5.
// Hasil >= 0; bukan angka -> null.
export function parseNumber(raw) {
  let s = String(raw ?? "").trim().replace(/\s/g, "");
  if (!/^\d[\d.,]*$/.test(s)) return null;
  if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
  else if (s.includes(",")) s = s.replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? round3(n) : null;
}

// Jumlah target menurut satuannya: Rp -> sampai 2 desimal (sen), selain itu sampai 3 desimal. Kolom angka (MoneyInput) mengirim
// angka baku "1234.5": titiknya desimal, bukan ribuan. Teks bebas gaya Indonesia ("62,5", "1.250.000") tetap terbaca.
export function targetAmount(raw, unit) {
  const text = String(raw ?? "").trim();
  if (/^\d+(\.\d+)?$/.test(text)) {
    const n = Number(text);
    return unit === "Rp" ? Math.round(n * 100) / 100 : round3(n);
  }
  if (unit === "Rp") {
    const n = Math.round(Number(text.replace(/[^\d]/g, "")));  // teks bebas: bilangan bulat saja
    return Number.isFinite(n) ? n : null;
  }
  return parseNumber(text);
}

// Sisa bulan di tahun target termasuk bulan berjalan; 12 bila tahunnya belum mulai, 0 bila sudah lewat.
export function monthsLeft(year, todayIso) {
  const y = Number(todayIso.slice(0, 4)), m = Number(todayIso.slice(5, 7));
  return y < year ? 12 : y > year ? 0 : 13 - m;
}

// Jumlah bulan yang sudah penuh berlalu di tahun target (0 bila belum mulai, 12 bila sudah lewat).
const completedMonths = (year, todayIso) => {
  const y = Number(todayIso.slice(0, 4)), m = Number(todayIso.slice(5, 7));
  return y < year ? 0 : y > year ? 12 : m - 1;
};

// Tanggal paling awal yang dibutuhkan untuk menghitung target-target ini (untuk membatasi query savings_entries).
export function earliestNeeded(targets, todayIso) {
  let min = `${todayIso.slice(0, 4)}-01-01`;
  for (const t of targets) {
    const from = t.start_on ?? `${t.year}-01-01`;
    if (from < min) min = String(from);
  }
  return min;
}

// target: baris tabel targets; goals: tabungan; entries: baris savings_entries (goal_id, amount, grams, occurred_on, opening).
//  gold    : gram emas yang dibeli bersih (beli - jual) pada tahun target, jadi mulai dari 0 gram.
//  savings : start_value (pada start_on; bawaan 1 Januari tahun target) + setoran bersih (setor - tarik) sesudahnya
//            sampai akhir tahun target, semua tabungan, termasuk beli emas. Naik-turun harga dan saldo awal item tidak dihitung.
//  goal    : saldo satu tabungan tertentu (nilai sekarang bila ada, kalau tidak total setoran).
//  manual  : current_value yang kamu isi sendiri.
export function targetProgress(target, goals, entries, todayIso) {
  const year = Number(target.year);
  const goal = Number(target.target_value);
  const left = monthsLeft(year, todayIso);
  const yearStart = `${year}-01-01`, yearEnd = `${year}-12-31`;
  const inRange = (e, from) => String(e.occurred_on) >= from && String(e.occurred_on) <= yearEnd;
  let value = 0, start = 0, startOn = null, goalName = null;

  if (target.kind === "gold") {
    const goldIds = new Set(goals.filter((g) => g.kind === "emas").map((g) => g.id));
    value = round3(entries
      .filter((e) => goldIds.has(e.goal_id) && e.grams != null && !e.opening && inRange(e, yearStart))
      .reduce((s, e) => s + Number(e.grams), 0));
  } else if (target.kind === "savings") {
    start = Number(target.start_value ?? 0);
    startOn = target.start_on ?? null;
    value = start + entries
      .filter((e) => !e.opening && inRange(e, String(startOn ?? yearStart)))
      .reduce((s, e) => s + Number(e.amount), 0);
  } else if (target.kind === "goal") {
    const g = goals.find((x) => x.id === target.goal_id);
    goalName = g?.name ?? null;
    value = g ? Number(g.current_value ?? g.saved_amount) : 0;
  } else {
    value = Number(target.current_value ?? 0);
  }

  const remaining = Math.max(0, round3(goal - value));
  const perMonth = left > 0
    ? (target.unit === "Rp" ? Math.ceil(remaining / left) : round3(remaining / left))
    : remaining;
  // "tertinggal" dari rencana linear sepanjang tahun, hanya untuk target yang mulai dari nol (emas, target lain).
  const linear = target.kind === "gold" || target.kind === "manual";
  const expected = (goal * completedMonths(year, todayIso)) / 12;

  return {
    id: target.id, name: target.name, kind: target.kind, unit: target.unit, year, goalName,
    started: Number(todayIso.slice(0, 4)) >= year,
    monthsLeft: left,
    target: goal, value, start, startOn,
    remaining, done: remaining === 0,
    pct: Math.round((value / goal) * 100),
    perMonth,
    behind: linear && value + 1e-9 < expected ? round3(expected - value) : 0,
  };
}
