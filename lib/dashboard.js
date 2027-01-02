const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export const monthKey = (y, m0) => `${y}-${String(m0 + 1).padStart(2, "0")}`;

// 6 bulan terakhir (termasuk bulan ini), terlama dulu.
export function lastMonths(now = new Date(), n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    return { key: monthKey(d.getFullYear(), d.getMonth()), label: MONTHS[d.getMonth()] };
  });
}

export const sixMonthsAgoStart = (now = new Date()) => {
  const d = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  return `${monthKey(d.getFullYear(), d.getMonth())}-01`;
};

const pctChange = (cur, prev) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);

export function summarize(transactions, now = new Date()) {
  const months = lastMonths(now).map((m) => ({ ...m, income: 0, expense: 0, saved: 0 }));
  const byKey = Object.fromEntries(months.map((m) => [m.key, m]));
  const expenseByCategory = {};
  const incomeByCategory = {};
  const thisKey = months.at(-1).key;

  for (const t of transactions) {
    const m = byKey[t.occurred_on.slice(0, 7)];
    if (!m) continue;
    const amt = Number(t.amount);
    if (t.type === "saving") { m.saved += amt; continue; } // menabung: bukan pemasukan, bukan pengeluaran
    if (t.type === "income") {
      m.income += amt;
      if (m.key === thisKey) incomeByCategory[t.category] = (incomeByCategory[t.category] ?? 0) + amt;
    } else {
      m.expense += amt;
      if (m.key === thisKey) expenseByCategory[t.category] = (expenseByCategory[t.category] ?? 0) + amt;
    }
  }

  const cur = months.at(-1), prev = months.at(-2);
  const categories = Object.entries(expenseByCategory)
    .map(([label, value]) => ({ label, value, share: cur.expense > 0 ? Math.round((value / cur.expense) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);

  const incomeCategories = Object.entries(incomeByCategory)
    .map(([label, value]) => ({ label, value, share: cur.income > 0 ? Math.round((value / cur.income) * 100) : 0 }))
    .sort((a, b) => b.value - a.value);

  return {
    months,
    categories,
    incomeCategories,
    topCategory: categories[0] ?? null,
    income: cur.income,
    expense: cur.expense,
    saved: cur.saved,
    net: cur.income - cur.expense,
    left: cur.income - cur.expense - cur.saved, // sisa setelah menabung
    incomeChange: pctChange(cur.income, prev.income),
    expenseChange: pctChange(cur.expense, prev.expense),
    savingsRate: cur.income > 0 ? Math.round(((cur.income - cur.expense) / cur.income) * 100) : 0,
  };
}

/* ---------- budget per kategori ---------- */

// budgets: baris budget bulan terpilih; categories: hasil summarize().categories
export function budgetUsage(budgets, categories) {
  const spentBy = Object.fromEntries(categories.map((c) => [c.label, c.value]));
  const rows = budgets.map((b) => {
    const limit = Number(b.monthly_limit);
    const spent = spentBy[b.category] ?? 0;
    const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    return {
      id: b.id, category: b.category, limit, spent, pct,
      remaining: limit - spent,
      status: pct > 100 ? "over" : pct >= 80 ? "near" : "ok",
    };
  }).sort((a, b) => b.pct - a.pct);

  const limit = rows.reduce((a, r) => a + r.limit, 0);
  const spent = rows.reduce((a, r) => a + r.spent, 0);
  const budgeted = new Set(rows.map((r) => r.category));
  return {
    rows,
    limit,
    spent,
    pct: limit > 0 ? Math.round((spent / limit) * 100) : 0,
    unbudgeted: categories.filter((c) => !budgeted.has(c.label)),
  };
}

/* ---------- tabungan & investasi ---------- */

// Nilai = nilai sekarang bila diisi (emas/saham naik-turun), selain itu total setoran.
export const savingValue = (g) => (g.current_value ?? g.saved_amount);

export function savingsSummary(goals, entries = []) {
  const value = goals.reduce((a, g) => a + Number(savingValue(g)), 0);
  const deposited = goals.reduce((a, g) => a + Number(g.saved_amount), 0);
  const tracked = goals.filter((g) => g.current_value != null);
  const gain = tracked.reduce((a, g) => a + Number(g.current_value) - Number(g.saved_amount), 0);
  return {
    value,
    deposited,
    gain: tracked.length ? gain : null,
    monthNet: entries.reduce((a, e) => a + Number(e.amount), 0),
  };
}

/* ---------- pilihan bulan (?month=YYYY-MM) ---------- */

// Mengembalikan tanggal 1 bulan terpilih; parameter tak valid jatuh ke bulan ini.
export function parseMonth(param, now = new Date()) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(param ?? "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date(now.getFullYear(), now.getMonth(), 1);
}

export const shiftMonth = (ref, delta) => new Date(ref.getFullYear(), ref.getMonth() + delta, 1);

export const keyOf = (d) => monthKey(d.getFullYear(), d.getMonth());

// [awal, awal bulan berikutnya) sebagai string tanggal, untuk filter .gte/.lt
export function monthRange(ref) {
  return { from: `${keyOf(ref)}-01`, to: `${keyOf(shiftMonth(ref, 1))}-01` };
}

// "1 Des 2026 – 31 Des 2026"
export function rangeLabel(ref) {
  const last = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
  const m = MONTHS[ref.getMonth()], y = ref.getFullYear();
  return `1 ${m} ${y} – ${last} ${m} ${y}`;
}


/* ---------- kalender harian & jalannya bulan ---------- */

// Total per hari di bulan terpilih: { "YYYY-MM-DD": { income, expense } }.
export function dailyTotals(transactions, ref) {
  const key = keyOf(ref);
  const out = {};
  for (const t of transactions) {
    if (!t.occurred_on.startsWith(key) || t.type === "saving") continue;
    const d = (out[t.occurred_on] ??= { income: 0, expense: 0 });
    d[t.type === "income" ? "income" : "expense"] += Number(t.amount);
  }
  return out;
}

// Sel kalender satu bulan, minggu mulai Senin. `null` = sel kosong sebelum tanggal 1.
// heat = 0..1, seberapa besar pengeluaran hari itu dibanding hari terboros bulan itu.
export function calendarCells(ref, daily, todayIso) {
  const y = ref.getFullYear(), m = ref.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7;
  const max = Math.max(0, ...Object.values(daily).map((d) => d.expense));
  const cells = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day++) {
    const iso = `${keyOf(ref)}-${String(day).padStart(2, "0")}`;
    const v = daily[iso] ?? { income: 0, expense: 0 };
    cells.push({
      day, iso, income: v.income, expense: v.expense,
      heat: max > 0 ? v.expense / max : 0,
      today: iso === todayIso, future: iso > todayIso,
    });
  }
  return cells;
}

// Hari ke berapa dalam bulan terpilih. Bulan lalu = penuh, bulan depan = 0.
export function monthProgress(ref, todayIso) {
  const days = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
  const key = keyOf(ref), tk = todayIso.slice(0, 7);
  const day = tk === key ? Number(todayIso.slice(8, 10)) : tk > key ? days : 0;
  return { day, days, left: days - day, current: tk === key };
}

// Budget dibandingkan dengan jalannya bulan: pemakaian yang jauh di depan hari = "terlalu cepat".
export function paceOf(pct, dayPct) {
  if (pct > 100) return { label: "Lewat batas", tone: "over" };
  if (pct >= 90) return { label: "Hampir habis", tone: "near" };
  if (pct >= 50 && pct >= dayPct + 15) return { label: "Terlalu cepat", tone: "near" };
  return { label: "Masih aman", tone: "ok" };
}

// Pemasukan per kategori selama n bulan terakhir (bulan terpilih sebagai bulan akhir): total, porsi, nilai per bulan,
// dan berapa bulan kategori itu muncul. Kolom "span" menghitung sejak bulan pertama yang punya pemasukan,
// supaya bulan sebelum kamu mulai mencatat tidak dihitung sebagai bulan kosong.
export function incomeBySource(transactions, now = new Date(), n = 6) {
  const months = lastMonths(now, n);
  const idx = Object.fromEntries(months.map((m, i) => [m.key, i]));
  const by = new Map();
  for (const t of transactions) {
    if (t.type !== "income") continue;
    const i = idx[t.occurred_on.slice(0, 7)];
    if (i === undefined) continue;
    if (!by.has(t.category)) by.set(t.category, Array(n).fill(0));
    by.get(t.category)[i] += Number(t.amount);
  }
  const first = Math.min(n, ...[...by.values()].map((c) => c.findIndex((v) => v > 0)).filter((i) => i >= 0));
  const span = by.size ? n - first : 0;
  const total = [...by.values()].reduce((a, c) => a + c.reduce((x, v) => x + v, 0), 0);
  const rows = [...by.entries()].map(([label, cells]) => {
    const sum = cells.reduce((a, v) => a + v, 0);
    return { label, total: sum, share: total > 0 ? Math.round((sum / total) * 100) : 0, cells, active: cells.filter((v) => v > 0).length };
  }).sort((a, b) => b.total - a.total);
  return { months, rows, total, span, max: Math.max(0, ...rows.flatMap((r) => r.cells)) };
}
