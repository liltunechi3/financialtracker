-- Riwayat tabungan terhubung ke transaksinya: menghapus salah satunya ikut menghapus yang lain.
-- Hanya menambah kolom dan merapikan sisa lama; total tabungan dan transaksi tidak berubah.
alter table public.savings_entries
  add column if not exists transaction_id uuid references public.transactions (id) on delete cascade;
create index if not exists savings_entries_transaction_id_idx on public.savings_entries (transaction_id);

-- 1) Kaitkan setoran lama dengan transaksi menabungnya (item, jumlah, tanggal, dan gram sama).
with t as (
  select id, goal_id, amount, occurred_on, grams,
         row_number() over (partition by goal_id, amount, occurred_on, grams order by created_at, id) as rn
    from public.transactions
   where type = 'saving' and goal_id is not null
), e as (
  select id, goal_id, amount, occurred_on, grams,
         row_number() over (partition by goal_id, amount, occurred_on, grams order by created_at, id) as rn
    from public.savings_entries
   where not opening and amount > 0 and transaction_id is null and note is distinct from 'Transaksi dihapus'
)
update public.savings_entries s
   set transaction_id = t.id
  from t
  join e on e.goal_id = t.goal_id and e.amount = t.amount and e.occurred_on = t.occurred_on
        and e.grams is not distinct from t.grams and e.rn = t.rn
 where s.id = e.id;

-- 2) Dulu menghapus transaksi meninggalkan setoran aslinya ditambah satu baris pembalik "Transaksi dihapus".
--    Total tabungan sudah dikoreksi saat itu, jadi kedua baris itu saling meniadakan dan dibuang berpasangan.
with rev as (
  select id, goal_id, amount, grams,
         row_number() over (partition by goal_id, amount, grams order by created_at, id) as rn
    from public.savings_entries
   where note = 'Transaksi dihapus'
), dep as (
  select id, goal_id, amount, grams,
         row_number() over (partition by goal_id, amount, grams order by created_at, id) as rn
    from public.savings_entries
   where not opening and amount > 0 and transaction_id is null and note is distinct from 'Transaksi dihapus'
), pair as (
  select rev.id as rev_id, dep.id as dep_id
    from rev join dep
      on dep.goal_id = rev.goal_id and dep.amount = -rev.amount
     and dep.grams is not distinct from (case when rev.grams is null then null else -rev.grams end)
     and dep.rn = rev.rn
)
delete from public.savings_entries
 where id in (select rev_id from pair union select dep_id from pair);
