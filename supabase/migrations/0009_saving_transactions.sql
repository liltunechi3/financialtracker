-- Jenis transaksi ketiga: "saving" (menabung). Setoran ke item tabungan dicatat sebagai transaksi
-- sehingga mengurangi sisa bulan itu, tanpa dihitung sebagai pengeluaran. Hanya menambah; data lama tidak berubah.
alter table public.transactions drop constraint if exists transactions_type_check;
alter table public.transactions add constraint transactions_type_check check (type in ('income', 'expense', 'saving'));
alter table public.transactions add column if not exists goal_id uuid references public.goals on delete set null;
alter table public.transactions add column if not exists grams numeric(12, 3);
