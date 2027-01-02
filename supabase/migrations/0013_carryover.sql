-- Sisa uang terbawa ke bulan berikutnya: jumlah (pemasukan - pengeluaran - setoran tabungan) semua transaksi
-- yang sudah tercatat sebelum tanggal tertentu. Dihitung di database supaya tidak terpotong batas 1.000 baris
-- dan tetap cepat. security invoker: aturan RLS berlaku, jadi hanya data pemilik sendiri yang dihitung.
create or replace function public.carryover(p_before date) returns numeric
language sql stable security invoker as $$
  select coalesce(sum(case type when 'income' then amount when 'expense' then -amount when 'saving' then -amount else 0 end), 0)
    from public.transactions
   where status = 'posted' and occurred_on < p_before;
$$;
