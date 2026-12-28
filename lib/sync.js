import { dueRuns } from "./automations.js";

// Membuat transaksi "menunggu tinjauan" untuk automasi yang tanggalnya sudah tiba di bulan berjalan.
// Aman dipanggil berulang: unique (automation_id, month) mencegah dobel, juga saat dua halaman terbuka bersamaan.
// Mengembalikan jumlah transaksi baru.
export async function syncAutomations(supabase, todayIso) {
  const [{ data: autos }, { data: runs }] = await Promise.all([
    supabase.from("automations").select("id, name, type, amount, category, wallet_id, day_of_month, start_month, active").eq("active", true),
    supabase.from("automation_runs").select("automation_id, month").eq("month", `${todayIso.slice(0, 7)}-01`),
  ]);
  let created = 0;
  for (const r of dueRuns(autos ?? [], runs ?? [], todayIso)) {
    const a = r.automation;
    const { data: run, error } = await supabase.from("automation_runs")
      .insert({ automation_id: a.id, month: r.month }).select("id").single();
    if (error) continue; // 23505 = sudah dibuat oleh halaman lain
    const { data: tx, error: txError } = await supabase.from("transactions").insert({
      type: a.type, amount: a.amount, category: a.category, wallet_id: a.wallet_id,
      note: `${a.name} (otomatis)`, occurred_on: r.date, status: "pending",
    }).select("id").single();
    if (txError) { await supabase.from("automation_runs").delete().eq("id", run.id); continue; }
    await supabase.from("automation_runs").update({ transaction_id: tx.id }).eq("id", run.id);
    created++;
  }
  return created;
}
