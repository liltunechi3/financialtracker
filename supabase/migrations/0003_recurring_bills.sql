-- Tagihan rutin bulanan (kos, BPJS, uang orang tua, dll) dengan tanggal jatuh tempo.

create table public.recurring_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  amount bigint not null check (amount > 0),
  category text not null default 'Tagihan',
  due_day int not null check (due_day between 1 and 31),
  -- tagihan baru muncul mulai bulan ini (tanggal 1), bukan di bulan-bulan sebelumnya
  start_month date not null default date_trunc('month', current_date)::date
    check (start_month = date_trunc('month', start_month)::date),
  created_at timestamptz not null default now()
);
create index on public.recurring_bills (user_id);

-- Satu baris per tagihan per bulan yang sudah dibayar. Menghapus transaksinya ikut membatalkan status lunas.
create table public.bill_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  bill_id uuid not null references public.recurring_bills on delete cascade,
  month date not null check (month = date_trunc('month', month)::date),
  amount bigint not null check (amount > 0),
  paid_on date not null,
  transaction_id uuid references public.transactions on delete cascade,
  created_at timestamptz not null default now(),
  unique (bill_id, month)
);
create index on public.bill_payments (user_id, month);
create index on public.bill_payments (transaction_id);

alter table public.recurring_bills enable row level security;
alter table public.bill_payments enable row level security;
create policy "owner full access" on public.recurring_bills for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner full access" on public.bill_payments for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
