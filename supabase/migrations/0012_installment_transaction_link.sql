-- Cicilan yang dibayar tertaut ke transaksinya. Menghapus transaksi itu (dari halaman Transaksi, atau tombol Batal)
-- otomatis mengembalikan cicilannya ke belum dibayar, supaya jadwal dan pengeluaran selalu sejalan.
alter table public.loan_installments
  add column if not exists transaction_id uuid references public.transactions (id) on delete set null;
create index if not exists loan_installments_transaction_id_idx on public.loan_installments (transaction_id);

create or replace function public.unpay_installment_on_transaction_delete() returns trigger
language plpgsql as $$
begin
  update public.loan_installments set paid_on = null, transaction_id = null where transaction_id = old.id;
  return old;
end $$;

drop trigger if exists unpay_installment_on_transaction_delete on public.transactions;
create trigger unpay_installment_on_transaction_delete
  before delete on public.transactions
  for each row execute function public.unpay_installment_on_transaction_delete();

-- Kaitkan cicilan lunas yang sudah ada dengan transaksinya (dicocokkan lewat catatan "<pinjaman> — cicilan ke-<nomor>").
update public.loan_installments i
   set transaction_id = t.id
  from public.loans l, public.transactions t
 where l.id = i.loan_id and l.user_id = t.user_id
   and i.paid_on is not null and i.transaction_id is null
   and t.category = 'Cicilan' and t.note = l.name || ' — cicilan ke-' || i.installment_no;
