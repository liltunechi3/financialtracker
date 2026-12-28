// Automasi: transaksi berulang bulanan yang dibuat otomatis dan menunggu tinjauan.

// Tanggal jatuh tempo di bulan itu; tanggal 31 di bulan 30 hari jatuh ke hari terakhir.
export function dueDateFor(monthIso, day) {
  const y = Number(monthIso.slice(0, 4)), m = Number(monthIso.slice(5, 7));
  const last = new Date(y, m, 0).getDate();
  return `${monthIso.slice(0, 8)}${String(Math.min(Number(day), last)).padStart(2, "0")}`;
}

// Automasi yang harus dibuat sekarang: aktif, sudah mulai, tanggalnya sudah tiba, dan belum
// punya baris di automation_runs untuk bulan berjalan. Hanya bulan berjalan, tidak mengejar bulan lalu.
export function dueRuns(automations, runs, todayIso) {
  const month = `${todayIso.slice(0, 7)}-01`;
  const done = new Set(runs.filter((r) => r.month === month).map((r) => r.automation_id));
  return automations
    .filter((a) => a.active && a.start_month <= month && !done.has(a.id))
    .map((a) => ({ automation: a, month, date: dueDateFor(month, a.day_of_month) }))
    .filter((r) => r.date <= todayIso);
}

// Tanggal eksekusi berikutnya, untuk ditampilkan: bulan ini bila belum lewat/ belum dibuat, selain itu bulan depan.
export function nextRun(a, runs, todayIso) {
  const month = `${todayIso.slice(0, 7)}-01`;
  const start = a.start_month > month ? a.start_month : month;
  const ran = runs.some((r) => r.automation_id === a.id && r.month === start);
  if (!ran && dueDateFor(start, a.day_of_month) >= todayIso) return dueDateFor(start, a.day_of_month);
  if (!ran && start === month) return dueDateFor(month, a.day_of_month); // sudah lewat tapi belum diproses
  const y = Number(start.slice(0, 4)), m = Number(start.slice(5, 7));
  const next = new Date(y, m, 1);
  return dueDateFor(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`, a.day_of_month);
}
