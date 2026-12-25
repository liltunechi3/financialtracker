const round3 = (n) => Math.round(n * 1000) / 1000;

// "6,5" (gaya Indonesia) dan "6.5" sama-sama dibaca 6.5. Hasil <= 0 atau bukan angka -> null.
export function parseGrams(raw) {
  const n = Number(String(raw ?? "").trim().replace(",", ".").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? round3(n) : null;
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

// target: {year, gold_grams, savings_amount}; entries: baris savings_entries (goal_id, amount, grams, occurred_on, opening).
// Emas dihitung dari pembelian bersih (beli - jual) dalam gram pada tahun target, sehingga mulai dari 0 gram.
// Tabungan dihitung dari setoran bersih (setor - tarik) semua tabungan & investasi pada tahun target, termasuk beli emas.
// Saldo awal dan naik-turun nilai pasar tidak dihitung.
export function targetProgress(target, goals, entries, todayIso) {
  const year = Number(target.year);
  const left = monthsLeft(year, todayIso);
  const out = { year, started: Number(todayIso.slice(0, 4)) >= year, monthsLeft: left, gold: null, savings: null };

  if (target.gold_grams) {
    const goal = Number(target.gold_grams);
    const goldIds = new Set(goals.filter((g) => g.kind === "emas").map((g) => g.id));
    const bought = round3(entries
      .filter((e) => goldIds.has(e.goal_id) && e.grams != null && !e.opening && String(e.occurred_on).startsWith(String(year)))
      .reduce((s, e) => s + Number(e.grams), 0));
    const remaining = Math.max(0, round3(goal - bought));
    const expected = (goal * completedMonths(year, todayIso)) / 12;
    out.gold = {
      target: goal,
      bought,
      remaining,
      pct: Math.round((bought / goal) * 100),
      perMonth: left > 0 ? round3(remaining / left) : remaining,
      behind: bought + 1e-9 < expected ? round3(expected - bought) : 0,
    };
  }

  if (target.savings_amount) {
    const goal = Number(target.savings_amount);
    const value = entries
      .filter((e) => !e.opening && String(e.occurred_on).startsWith(String(year)))
      .reduce((s, e) => s + Number(e.amount), 0);
    const remaining = Math.max(0, goal - value);
    out.savings = {
      target: goal,
      value,
      remaining,
      pct: Math.round((value / goal) * 100),
      perMonth: left > 0 ? Math.ceil(remaining / left) : remaining,
    };
  }
  return out;
}
