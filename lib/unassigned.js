import { netFlow } from "@/lib/sources";
import { today } from "@/lib/format";

// Transaksi tanpa sumber hanya masuk ke saldo lewat sumber utama. Selama belum ada sumber utama
// (mis. belum ada sumber sama sekali), arusnya dihitung di sini supaya saldo tetap mengikuti transaksi.
export async function unassignedFlow(supabase) {
  const { count } = await supabase.from("wallets").select("id", { count: "exact", head: true }).eq("is_default", true);
  if ((count ?? 0) > 0) return 0;
  const { data } = await supabase.from("transactions")
    .select("type, amount, occurred_on, status").is("wallet_id", null).eq("status", "posted").lte("occurred_on", today());
  return netFlow(data ?? [], today());
}
