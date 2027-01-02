"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { buildSchedule } from "@/lib/amortization";
import { today, SAVING_KINDS, CATEGORIES, cleanCategory } from "@/lib/format";
import { paymentDate } from "@/lib/bills";
import { parseGrams, targetAmount, targetUnit, TARGET_KINDS } from "@/lib/targets";
import { round2 } from "@/lib/numfmt";
import { loanProblem, installmentPaymentDate } from "@/lib/loans";
import { reverseEffect } from "@/lib/savings";

const str = (fd, k) => String(fd.get(k) ?? "").trim();
const num = (fd, k) => Number(String(fd.get(k) ?? "").replace(/[^\d.]/g, ""));
// Nominal rupiah: boleh sen, dibulatkan ke 2 desimal. (Cicilan memakai num() karena jadwalnya per rupiah.)
const money = (fd, k) => round2(num(fd, k));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuidOrNull = (fd, k) => { const v = str(fd, k); return UUID.test(v) ? v : null; };

async function db() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return supabase;
}

function check(error) {
  if (error) throw new Error(error.message);
}

/* ---------- auth ---------- */

export async function login(_prev, fd) {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: str(fd, "email"), password: str(fd, "password") });
  if (error) {
    return { error: error.code === "email_not_confirmed"
      ? "Email belum dikonfirmasi. Klik link di email dari Supabase, lalu coba lagi."
      : error.code === "invalid_credentials" ? "Email atau password salah." : error.message };
  }
  redirect("/dashboard");
}

export async function signup(_prev, fd) {
  const supabase = createClient();
  const { data, error } = await supabase.auth.signUp({ email: str(fd, "email"), password: str(fd, "password") });
  if (error) return { error: error.message };
  if (!data.session) return { info: "Cek email untuk konfirmasi, lalu login." };
  redirect("/dashboard");
}

export async function logout() {
  await createClient().auth.signOut();
  redirect("/login");
}

/* ---------- transaksi ---------- */

// Kategori pilihan; bila "Lainnya" dan kolom tulis sendiri terisi, pakai tulisan itu.
function categoryOf(fd) {
  const picked = str(fd, "category") || "Lainnya";
  const custom = cleanCategory(str(fd, "custom_category"), CATEGORIES.expense);
  return picked === "Lainnya" && custom ? custom : picked;
}

export async function addTransaction(fd) {
  const kind = str(fd, "type");
  // Tagihan rutin dan cicilan: kategori, nominal, dan tanggal ikut data yang diisi di halamannya, jadi bukan dari form.
  if (kind === "bill") return payBill(fd);
  if (kind === "installment") return payInstallment(fd);

  const supabase = await db();
  const amount = money(fd, "amount");
  if (!(amount > 0)) return;
  const date = str(fd, "occurred_on") || today();

  if (kind === "saving") return addSavingTransaction(supabase, fd, amount, date);

  check((await supabase.from("transactions").insert({
    type: kind === "income" ? "income" : "expense",
    amount,
    category: categoryOf(fd),
    note: str(fd, "note") || null,
    occurred_on: date,
    wallet_id: uuidOrNull(fd, "wallet_id"),
  })).error);
  revalidatePath("/", "layout");
}

// Menabung dari form transaksi: catat transaksi jenis "saving" dan tambahkan ke item tabungannya.
async function addSavingTransaction(supabase, fd, amount, date) {
  const goalId = uuidOrNull(fd, "goal_id");
  if (!goalId) return;
  const { data: goal } = await supabase.from("goals").select("name, kind, saved_amount, grams").eq("id", goalId).single();
  if (!goal) return;
  const g = goal.kind === "emas" ? parseGrams(fd.get("grams")) : null;
  const note = str(fd, "note");

  const { data: tx, error } = await supabase.from("transactions").insert({
    type: "saving", amount, category: "Tabungan", note: note || goal.name,
    occurred_on: date, goal_id: goalId, grams: g, wallet_id: uuidOrNull(fd, "wallet_id"),
  }).select("id").single();
  check(error);

  const update = { saved_amount: round2(Number(goal.saved_amount) + amount) };
  if (g !== null) update.grams = Math.round((Number(goal.grams ?? 0) + g) * 1000) / 1000;
  const { error: upErr } = await supabase.from("goals").update(update).eq("id", goalId);
  if (upErr) { // batalkan transaksinya supaya tidak ada catatan tanpa setoran
    await supabase.from("transactions").delete().eq("id", tx.id);
    check(upErr);
  }
  await logEntry(supabase, goalId, amount, note, g, false, date, tx.id);
  revalidatePath("/", "layout");
}

export async function deleteTransaction(fd) {
  const supabase = await db();
  const id = str(fd, "id");
  const { data: tx } = await supabase.from("transactions").select("type, amount, goal_id, grams").eq("id", id).single();
  // Riwayat tabungan yang tertaut ikut terhapus bersama transaksinya (on delete cascade).
  const { count: linked } = await supabase.from("savings_entries").select("id", { count: "exact", head: true }).eq("transaction_id", id);
  check((await supabase.from("transactions").delete().eq("id", id)).error);

  // Menghapus transaksi menabung mengembalikan setorannya dari item tabungan.
  if (tx?.type === "saving" && tx.goal_id) {
    const { data: goal } = await supabase.from("goals").select("saved_amount, grams").eq("id", tx.goal_id).single();
    if (goal) {
      check((await supabase.from("goals").update(reverseEffect(goal, tx)).eq("id", tx.goal_id)).error);
      // Catatan lama tanpa tautan: tinggalkan baris pembalik supaya riwayat tetap cocok dengan totalnya.
      if (!linked) await logEntry(supabase, tx.goal_id, -Number(tx.amount), "Transaksi dihapus", tx.grams === null ? null : -Number(tx.grams));
    }
  }
  revalidatePath("/", "layout");
}

/* ---------- budget (per bulan, per kategori) ---------- */

const MONTH_START = /^\d{4}-(0[1-9]|1[0-2])-01$/;
const monthParam = (fd, k) => {
  const v = str(fd, k);
  if (MONTH_START.test(v)) return v;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};

export async function saveBudget(fd) {
  const supabase = await db();
  const limit = money(fd, "monthly_limit");
  // "__custom" = kategori tulis sendiri; selain itu kategori yang dipilih (bawaan atau buatan sendiri sebelumnya).
  const picked = str(fd, "category");
  const category = picked === "__custom" ? cleanCategory(str(fd, "custom_category"), CATEGORIES.expense) : cleanCategory(picked);
  if (!category || !(limit > 0)) return;
  const { data: { user } } = await supabase.auth.getUser();
  check((await supabase.from("budgets").upsert(
    { user_id: user.id, month: monthParam(fd, "month"), category, monthly_limit: limit },
    { onConflict: "user_id,month,category" }
  )).error);
  revalidatePath("/", "layout");
}

// Menyalin budget bulan lalu ke bulan terpilih; kategori yang sudah punya budget dibiarkan.
export async function copyBudgets(fd) {
  const supabase = await db();
  const from = str(fd, "from");
  const to = str(fd, "to");
  if (!MONTH_START.test(from) || !MONTH_START.test(to) || from === to) return;
  const { data: src, error } = await supabase.from("budgets").select("category, monthly_limit").eq("month", from);
  check(error);
  if (!src?.length) return;
  const { data: { user } } = await supabase.auth.getUser();
  check((await supabase.from("budgets").upsert(
    src.map((b) => ({ user_id: user.id, month: to, category: b.category, monthly_limit: b.monthly_limit })),
    { onConflict: "user_id,month,category", ignoreDuplicates: true }
  )).error);
  revalidatePath("/", "layout");
}

export async function deleteBudget(fd) {
  const supabase = await db();
  check((await supabase.from("budgets").delete().eq("id", str(fd, "id"))).error);
  revalidatePath("/", "layout");
}

/* ---------- tabungan & investasi ---------- */

const KINDS = SAVING_KINDS.map((k) => k.value);

async function logEntry(supabase, goalId, amount, note, grams = null, opening = false, date = today(), transactionId = null) {
  check((await supabase.from("savings_entries").insert({
    goal_id: goalId, amount, note: note || null, occurred_on: date, grams, opening, transaction_id: transactionId,
  })).error);
}

export async function addGoal(fd) {
  const supabase = await db();
  const name = str(fd, "name");
  if (!name) return;
  const target = money(fd, "target_amount");
  const initial = money(fd, "saved_amount") || 0;
  const kind = KINDS.includes(str(fd, "kind")) ? str(fd, "kind") : "lainnya";
  const { data, error } = await supabase.from("goals").insert({
    name,
    kind,
    target_amount: target > 0 ? target : null,
    saved_amount: initial,
    deadline: str(fd, "deadline") || null,
    // gram awal hanya disimpan di tabungan, tidak dicatat sebagai pembelian (agar tidak dihitung ke target tahun berjalan)
    grams: kind === "emas" ? parseGrams(fd.get("grams")) : null,
  }).select("id").single();
  check(error);
  if (initial > 0) await logEntry(supabase, data.id, initial, "Saldo awal", null, true);
  revalidatePath("/", "layout");
}

// direction = deposit | withdraw; penarikan tidak boleh melebihi saldo (rupiah maupun gram).
// Untuk emas, gram boleh diisi: dicatat di riwayat dan dipakai untuk target gram.
export async function moveGoal(fd) {
  const supabase = await db();
  const amount = money(fd, "amount");
  if (!(amount > 0)) return;
  const id = str(fd, "id");
  const withdraw = str(fd, "direction") === "withdraw";
  const { data: goal } = await supabase.from("goals").select("saved_amount, kind, grams").eq("id", id).single();
  if (!goal) return;
  const saved = Number(goal.saved_amount);
  if (withdraw && amount > saved) return;

  const g = goal.kind === "emas" ? parseGrams(fd.get("grams")) : null;
  const held = Number(goal.grams ?? 0);
  if (withdraw && g !== null && g > held) return;

  const update = { saved_amount: round2(withdraw ? saved - amount : saved + amount) };
  if (g !== null) update.grams = Math.round((withdraw ? held - g : held + g) * 1000) / 1000;
  check((await supabase.from("goals").update(update).eq("id", id)).error);
  await logEntry(supabase, id, withdraw ? -amount : amount, str(fd, "note"), g === null ? null : withdraw ? -g : g);
  revalidatePath("/", "layout");
}

// Hapus satu baris riwayat tabungan: efeknya pada item dibatalkan (setoran dikurangi, penarikan dikembalikan).
// Bila barisnya berasal dari transaksi menabung, transaksinya ikut terhapus supaya keduanya tetap sejalan.
export async function deleteSavingEntry(fd) {
  const supabase = await db();
  const id = str(fd, "id");
  const { data: entry } = await supabase.from("savings_entries").select("goal_id, amount, grams, transaction_id").eq("id", id).single();
  if (!entry) return;
  const { data: goal } = await supabase.from("goals").select("saved_amount, grams").eq("id", entry.goal_id).single();
  if (!goal) return;
  // Menghapus transaksinya juga menghapus baris riwayat ini (on delete cascade).
  const target = entry.transaction_id
    ? supabase.from("transactions").delete().eq("id", entry.transaction_id)
    : supabase.from("savings_entries").delete().eq("id", id);
  check((await target).error);
  check((await supabase.from("goals").update(reverseEffect(goal, entry)).eq("id", entry.goal_id)).error);
  revalidatePath("/", "layout");
}

// Nilai pasar sekarang (emas/saham/reksa dana); kosong = kembali memakai total setoran.
export async function setGoalValue(fd) {
  const supabase = await db();
  const raw = str(fd, "current_value");
  const value = raw === "" ? null : money(fd, "current_value");
  if (value !== null && !(value >= 0)) return;
  check((await supabase.from("goals").update({ current_value: value }).eq("id", str(fd, "id"))).error);
  revalidatePath("/", "layout");
}

export async function deleteGoal(fd) {
  const supabase = await db();
  check((await supabase.from("goals").delete().eq("id", str(fd, "id"))).error);
  revalidatePath("/", "layout");
}

/* ---------- pinjaman & cicilan ---------- */

export async function createLoan(fd) {
  const supabase = await db();
  const loan = {
    name: str(fd, "name"),
    lender: str(fd, "lender") || null,
    principal: num(fd, "principal"),
    annual_rate: num(fd, "annual_rate"),
    tenor_months: Math.trunc(num(fd, "tenor_months")),
    method: str(fd, "method") === "flat" ? "flat" : "annuity",
    start_date: str(fd, "start_date") || today(),
    due_day: Math.min(31, Math.max(1, Math.trunc(num(fd, "due_day")) || 1)),
  };
  if (!loan.name) return;
  const problem = loanProblem(loan);
  if (problem) redirect(`/loans?error=${problem}`); // pesan jelas, bukan halaman error

  const schedule = buildSchedule({
    principal: loan.principal,
    annualRatePct: loan.annual_rate,
    tenor: loan.tenor_months,
    method: loan.method,
    startDate: loan.start_date,
    dueDay: loan.due_day,
  });

  const { data, error } = await supabase.from("loans").insert(loan).select("id").single();
  check(error);
  const { error: e2 } = await supabase.from("loan_installments").insert(
    schedule.map((r) => ({ ...r, loan_id: data.id }))
  );
  if (e2) {
    await supabase.from("loans").delete().eq("id", data.id); // jangan tinggalkan pinjaman tanpa jadwal
    throw new Error(e2.message);
  }
  revalidatePath("/", "layout");
  redirect(`/loans/${data.id}`);
}

export async function deleteLoan(fd) {
  const supabase = await db();
  check((await supabase.from("loans").delete().eq("id", str(fd, "id"))).error);
  revalidatePath("/", "layout");
  redirect("/loans");
}

// Menandai lunas sekaligus mencatat pengeluaran kategori "Cicilan". Transaksinya jatuh di bulan cicilan itu
// (bayar di muka tetap masuk bulannya) dan tertaut ke cicilannya, jadi bisa dibatalkan dari kedua sisi.
export async function payInstallment(fd) {
  const supabase = await db();
  const id = str(fd, "id");
  const { data: inst } = await supabase
    .from("loan_installments")
    .select("amount, installment_no, paid_on, due_date, loans(name)")
    .eq("id", id)
    .single();
  if (!inst || inst.paid_on) return;

  const { data: updated, error } = await supabase
    .from("loan_installments")
    .update({ paid_on: today() })
    .eq("id", id)
    .is("paid_on", null)
    .select("id");
  check(error);
  if (!updated?.length) return; // sudah dibayar oleh request lain

  const { data: tx, error: txError } = await supabase.from("transactions").insert({
    type: "expense",
    amount: inst.amount,
    category: "Cicilan",
    note: `${inst.loans.name} — cicilan ke-${inst.installment_no}`,
    occurred_on: installmentPaymentDate(inst.due_date, today()),
    wallet_id: uuidOrNull(fd, "wallet_id"),
  }).select("id").single();
  if (txError) { // batalkan lunasnya supaya tidak ada cicilan lunas tanpa pengeluaran
    await supabase.from("loan_installments").update({ paid_on: null }).eq("id", id);
    throw new Error(txError.message);
  }
  check((await supabase.from("loan_installments").update({ transaction_id: tx.id }).eq("id", id)).error);
  revalidatePath("/", "layout");
}

// Batalkan lunas: transaksi pembayarannya ikut dihapus (database lalu mengembalikan cicilan ke belum dibayar).
export async function unpayInstallment(fd) {
  const supabase = await db();
  const id = str(fd, "id");
  const { data: inst } = await supabase.from("loan_installments").select("paid_on, transaction_id").eq("id", id).single();
  if (!inst?.paid_on) return;
  if (inst.transaction_id) check((await supabase.from("transactions").delete().eq("id", inst.transaction_id)).error);
  check((await supabase.from("loan_installments").update({ paid_on: null, transaction_id: null }).eq("id", id)).error);
  revalidatePath("/", "layout");
}

/* ---------- tagihan rutin ---------- */

// Form memakai <input type="month"> (YYYY-MM); disimpan sebagai tanggal 1.
const monthInput = (fd, k) => {
  const v = str(fd, k);
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? `${v}-01` : monthParam(fd, k);
};

export async function addBill(fd) {
  const supabase = await db();
  const name = str(fd, "name");
  const amount = money(fd, "amount");
  const dueDay = Math.trunc(num(fd, "due_day"));
  if (!name || !(amount > 0) || !(dueDay >= 1 && dueDay <= 31)) return;
  const category = CATEGORIES.expense.includes(str(fd, "category")) ? str(fd, "category") : "Tagihan";
  check((await supabase.from("recurring_bills").insert({
    name, amount, category, due_day: dueDay, start_month: monthInput(fd, "start_month"),
  })).error);
  revalidatePath("/", "layout");
}

// Menghapus tagihan tidak menghapus transaksi yang sudah tercatat.
export async function deleteBill(fd) {
  const supabase = await db();
  check((await supabase.from("recurring_bills").delete().eq("id", str(fd, "id"))).error);
  revalidatePath("/", "layout");
}

// Menandai lunas untuk satu bulan sekaligus mencatat pengeluaran di bulan tagihan itu.
export async function payBill(fd) {
  const supabase = await db();
  const id = str(fd, "id");
  const month = monthParam(fd, "month");
  const { data: bill } = await supabase
    .from("recurring_bills").select("name, amount, category, due_day, start_month").eq("id", id).single();
  if (!bill || bill.start_month > month) return;

  const ref = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1);
  // unique (bill_id, month) mencegah dobel bayar bila tombol diklik dua kali
  const { data: pay, error } = await supabase
    .from("bill_payments").insert({ bill_id: id, month, amount: bill.amount, paid_on: today() }).select("id").single();
  if (error?.code === "23505") return;
  check(error);

  const label = ref.toLocaleDateString("id-ID", { month: "short", year: "numeric" });
  const { data: tx, error: txError } = await supabase.from("transactions").insert({
    type: "expense",
    amount: bill.amount,
    category: bill.category,
    note: `${bill.name} — ${label}`,
    occurred_on: paymentDate(ref, bill.due_day, today()),
    wallet_id: uuidOrNull(fd, "wallet_id"),
  }).select("id").single();
  if (txError) {
    await supabase.from("bill_payments").delete().eq("id", pay.id);
    throw new Error(txError.message);
  }
  check((await supabase.from("bill_payments").update({ transaction_id: tx.id }).eq("id", pay.id)).error);
  revalidatePath("/", "layout");
}

// Membatalkan status lunas: menghapus transaksinya (status lunas ikut terhapus lewat cascade).
export async function unpayBill(fd) {
  const supabase = await db();
  const { data: pay } = await supabase
    .from("bill_payments").select("id, transaction_id").eq("bill_id", str(fd, "id")).eq("month", monthParam(fd, "month")).maybeSingle();
  if (!pay) return;
  if (pay.transaction_id) check((await supabase.from("transactions").delete().eq("id", pay.transaction_id)).error);
  check((await supabase.from("bill_payments").delete().eq("id", pay.id)).error);
  revalidatePath("/", "layout");
}

/* ---------- target ---------- */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function addTarget(fd) {
  const supabase = await db();
  const kind = str(fd, "kind");
  if (!TARGET_KINDS.some((k) => k.value === kind)) return;
  const year = Math.trunc(num(fd, "year"));
  if (!(year >= 2000 && year <= 2100)) return;

  const unit = targetUnit(kind, str(fd, "unit"));
  const value = kind === "gold" ? parseGrams(fd.get("target_value")) : targetAmount(fd.get("target_value"), unit);
  const name = str(fd, "name") || (kind === "gold" ? "Emas" : kind === "savings" ? "Tabungan" : "");
  if (!name || !(value > 0)) return;

  const row = { name, kind, unit, target_value: value, year };
  if (kind === "goal") {
    row.goal_id = str(fd, "goal_id");
    if (!row.goal_id) return;
  }
  if (kind === "savings") {
    const start = Math.max(0, targetAmount(fd.get("start_value"), "Rp") || 0);
    row.start_value = start;
    row.start_on = start > 0 && DATE_RE.test(str(fd, "start_on")) ? str(fd, "start_on") : null;
  }
  if (kind === "manual") {
    const now = targetAmount(fd.get("current_value"), unit);
    row.current_value = now > 0 ? now : 0;
  }
  check((await supabase.from("targets").insert(row)).error);
  revalidatePath("/", "layout");
}

// Hanya untuk target "lain": progres diisi sendiri.
export async function setTargetProgress(fd) {
  const supabase = await db();
  const id = str(fd, "id");
  const { data: t } = await supabase.from("targets").select("kind, unit").eq("id", id).single();
  if (!t || t.kind !== "manual") return;
  const value = targetAmount(fd.get("current_value"), t.unit);
  if (value === null || !(value >= 0)) return;
  check((await supabase.from("targets").update({ current_value: value }).eq("id", id)).error);
  revalidatePath("/", "layout");
}

// Ubah target yang sudah ada: nama, besar target, tahun, dan bagian khas jenisnya (tabungan awal, item tabungan, satuan).
// Jenisnya tetap; untuk jenis lain hapus lalu tambah baru.
export async function updateTarget(fd) {
  const supabase = await db();
  const id = uuidOrNull(fd, "id");
  if (!id) return;
  const { data: t } = await supabase.from("targets").select("kind").eq("id", id).maybeSingle();
  if (!t) return;
  const year = Math.trunc(num(fd, "year"));
  if (!(year >= 2000 && year <= 2100)) return;
  const unit = targetUnit(t.kind, str(fd, "unit"));
  const value = t.kind === "gold" ? parseGrams(fd.get("target_value")) : targetAmount(fd.get("target_value"), unit);
  const name = str(fd, "name").slice(0, 60);
  if (!name || !(value > 0)) return;

  const row = { name, unit, target_value: value, year };
  if (t.kind === "goal") {
    row.goal_id = uuidOrNull(fd, "goal_id");
    if (!row.goal_id) return;
  }
  if (t.kind === "savings") {
    const start = Math.max(0, targetAmount(fd.get("start_value"), "Rp") || 0);
    row.start_value = start;
    row.start_on = start > 0 && DATE_RE.test(str(fd, "start_on")) ? str(fd, "start_on") : null;
  }
  check((await supabase.from("targets").update(row).eq("id", id)).error);
  revalidatePath("/", "layout");
}
export async function deleteTarget(fd) {
  const supabase = await db();
  check((await supabase.from("targets").delete().eq("id", str(fd, "id"))).error);
  revalidatePath("/", "layout");
}


/* ---------- automasi & tinjauan ---------- */

export async function addAutomation(fd) {
  const supabase = await db();
  const name = str(fd, "name"), amount = money(fd, "amount");
  const day = Math.round(num(fd, "day_of_month"));
  if (!name || !(amount > 0) || !(day >= 1 && day <= 31)) return;
  const type = str(fd, "type") === "income" ? "income" : "expense";
  const list = CATEGORIES[type];
  check((await supabase.from("automations").insert({
    name, type, amount, day_of_month: day,
    category: list.includes(str(fd, "category")) ? str(fd, "category") : "Lainnya",
    wallet_id: uuidOrNull(fd, "wallet_id"),
    start_month: monthInput(fd, "start_month"),
  })).error);
  revalidatePath("/", "layout");
}

export async function toggleAutomation(fd) {
  const supabase = await db();
  const id = uuidOrNull(fd, "id");
  if (!id) return;
  check((await supabase.from("automations").update({ active: str(fd, "active") === "true" }).eq("id", id)).error);
  revalidatePath("/", "layout");
}

export async function deleteAutomation(fd) {
  const supabase = await db();
  const id = uuidOrNull(fd, "id");
  if (!id) return;
  check((await supabase.from("automations").delete().eq("id", id)).error);
  revalidatePath("/", "layout");
}

// Setujui: transaksi masuk ke hitungan. Hanya yang berstatus pending yang bisa diubah.
export async function approveTransaction(fd) {
  const supabase = await db();
  const id = uuidOrNull(fd, "id");
  if (!id) return;
  check((await supabase.from("transactions").update({ status: "posted" }).eq("id", id).eq("status", "pending")).error);
  revalidatePath("/", "layout");
}

export async function approveAll() {
  const supabase = await db();
  check((await supabase.from("transactions").update({ status: "posted" }).eq("status", "pending")).error);
  revalidatePath("/", "layout");
}

// Tolak: transaksi dihapus. Baris automation_runs tetap ada sehingga bulan itu tidak dibuat ulang.
export async function rejectTransaction(fd) {
  const supabase = await db();
  const id = uuidOrNull(fd, "id");
  if (!id) return;
  check((await supabase.from("transactions").delete().eq("id", id).eq("status", "pending")).error);
  revalidatePath("/", "layout");
}

/* ---------- sumber & transfer ---------- */

const SOURCE_KIND_VALUES = ["cash", "bank", "ewallet"];

export async function addSource(fd) {
  const supabase = await db();
  const name = str(fd, "name");
  if (!name) return;
  const kind = SOURCE_KIND_VALUES.includes(str(fd, "kind")) ? str(fd, "kind") : "bank";
  const raw = str(fd, "opening_balance").replace(/[^\d.-]/g, "");
  const opening = raw === "" || raw === "-" ? 0 : round2(Number(raw));
  const { count } = await supabase.from("wallets").select("id", { count: "exact", head: true });
  check((await supabase.from("wallets").insert({
    name, kind, opening_balance: Number.isFinite(opening) ? opening : 0,
    opening_date: DATE_RE.test(str(fd, "opening_date")) ? str(fd, "opening_date") : today(),
    is_default: (count ?? 0) === 0, // sumber pertama otomatis menjadi sumber utama
  })).error);
  revalidatePath("/", "layout");
}

export async function setDefaultSource(fd) {
  const supabase = await db();
  const id = uuidOrNull(fd, "id");
  if (!id) return;
  check((await supabase.from("wallets").update({ is_default: false }).eq("is_default", true)).error);
  check((await supabase.from("wallets").update({ is_default: true }).eq("id", id)).error);
  revalidatePath("/", "layout");
}

// Menghapus sumber: transaksinya tetap ada (wallet_id menjadi kosong). Bila sumber utama dihapus,
// sumber lain yang tertua menjadi sumber utama supaya transaksi tanpa sumber tetap terhitung.
export async function deleteSource(fd) {
  const supabase = await db();
  const id = uuidOrNull(fd, "id");
  if (!id) return;
  const { data: w } = await supabase.from("wallets").select("is_default").eq("id", id).maybeSingle();
  check((await supabase.from("wallets").delete().eq("id", id)).error);
  if (w?.is_default) {
    const { data: next } = await supabase.from("wallets").select("id").order("created_at").limit(1);
    if (next?.[0]) check((await supabase.from("wallets").update({ is_default: true }).eq("id", next[0].id)).error);
  }
  revalidatePath("/", "layout");
}

export async function addTransfer(fd) {
  const supabase = await db();
  const from = uuidOrNull(fd, "from_wallet"), to = uuidOrNull(fd, "to_wallet"), amount = money(fd, "amount");
  if (!from || !to || from === to || !(amount > 0)) return;
  check((await supabase.from("transfers").insert({
    from_wallet: from, to_wallet: to, amount,
    occurred_on: DATE_RE.test(str(fd, "occurred_on")) ? str(fd, "occurred_on") : today(),
    note: str(fd, "note") || null,
  })).error);
  revalidatePath("/", "layout");
}
