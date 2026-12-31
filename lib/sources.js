// Sumber: tempat uang disimpan atau berasal (tunai, rekening bank, e-wallet), jenis, pengelompokan, dan total saldo.
export const SOURCE_KINDS = [
  { value: "cash", label: "Tunai", icon: "wallet" },
  { value: "bank", label: "Rekening bank", icon: "bank" },
  { value: "ewallet", label: "E-wallet", icon: "phone" },
];
export const sourceKind = (v) => SOURCE_KINDS.find((k) => k.value === v) ?? SOURCE_KINDS[1];

// rows: baris wallets yang sudah digabung dengan `balance` dari view wallet_balances.
export const totalBalance = (rows) => rows.reduce((a, w) => a + Number(w.balance || 0), 0);

// Kelompok per jenis (hanya yang berisi), urutan mengikuti SOURCE_KINDS; sumber utama paling atas.
export function groupSources(rows) {
  return SOURCE_KINDS.map((k) => {
    const items = rows.filter((w) => w.kind === k.value)
      .sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.name.localeCompare(b.name));
    return { ...k, items, total: totalBalance(items) };
  }).filter((g) => g.items.length > 0);
}

// Arus bersih transaksi yang belum punya sumber (pemasukan menambah, selebihnya mengurangi) sampai hari ini.
// Hanya transaksi berstatus posted; rows: { type, amount, occurred_on, status }.
export const netFlow = (rows, todayIso) => rows
  .filter((t) => (t.status ?? "posted") === "posted" && t.occurred_on <= todayIso)
  .reduce((a, t) => a + (t.type === "income" ? 1 : -1) * Number(t.amount || 0), 0);

export function withBalances(sources, balances) {
  const by = Object.fromEntries(balances.map((b) => [b.id, Number(b.balance)]));
  return sources.map((w) => ({ ...w, balance: by[w.id] ?? Number(w.opening_balance) }));
}
