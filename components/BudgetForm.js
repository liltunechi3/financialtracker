"use client";
import { useState } from "react";
import MoneyInput from "@/components/MoneyInput";

// Tambah atau ubah budget satu kategori. Kategori bawaan, kategori buatan sendiri sebelumnya, atau tulis baru.
// Menyimpan kategori yang sudah punya budget bulan itu = mengubah batasnya.
export default function BudgetForm({ action, month, categories, extra = [] }) {
  const [cat, setCat] = useState(categories[0]);
  return (
    <form action={action} className="form">
      <input type="hidden" name="month" value={month} />
      <select name="category" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kategori">
        {categories.map((c) => <option key={c}>{c}</option>)}
        {extra.length > 0 && <optgroup label="Kategori sendiri">{extra.map((c) => <option key={c}>{c}</option>)}</optgroup>}
        <option value="__custom">+ Kategori baru…</option>
      </select>
      {cat === "__custom" && <input name="custom_category" placeholder="Nama kategori (mis. Kucing, Hobi)" maxLength={40} required />}
      <MoneyInput name="monthly_limit" decimals={2} placeholder="Batas bulan ini (Rp)" required />
      <button>Simpan</button>
    </form>
  );
}
