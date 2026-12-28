-- Dompet, transfer antar dompet, automasi transaksi, dan antrean tinjauan.
-- Hanya menambah tabel dan kolom; data yang sudah ada tidak diubah.

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  kind text not null default 'bank' check (kind in ('cash', 'bank', 'ewallet')),
  -- saldo pada opening_date; transaksi sebelum tanggal itu tidak dihitung
  opening_balance bigint not null default 0,
  opening_date date not null default (now() at time zone 'Asia/Jakarta')::date,
  -- transaksi tanpa dompet dihitung ke dompet utama
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.wallets (user_id);
create unique index wallets_one_default on public.wallets (user_id) where is_default;

create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  from_wallet uuid not null references public.wallets on delete cascade,
  to_wallet uuid not null references public.wallets on delete cascade,
  amount bigint not null check (amount > 0),
  occurred_on date not null default (now() at time zone 'Asia/Jakarta')::date,
  note text,
  created_at timestamptz not null default now(),
  check (from_wallet <> to_wallet)
);
create index on public.transfers (user_id, occurred_on desc);
create index on public.transfers (from_wallet);
create index on public.transfers (to_wallet);

alter table public.transactions
  add column wallet_id uuid references public.wallets on delete set null,
  -- 'pending' = dibuat otomatis, menunggu disetujui; tidak dihitung di ringkasan mana pun
  add column status text not null default 'posted' check (status in ('posted', 'pending'));
create index on public.transactions (wallet_id);
create index on public.transactions (user_id, status);

-- Transaksi berulang yang dibuat otomatis (gaji, langganan, dll) lalu menunggu tinjauan.
create table public.automations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  amount bigint not null check (amount > 0),
  category text not null default 'Lainnya',
  wallet_id uuid references public.wallets on delete set null,
  day_of_month int not null check (day_of_month between 1 and 31),
  start_month date not null default date_trunc('month', (now() at time zone 'Asia/Jakarta'))::date
    check (start_month = date_trunc('month', start_month)::date),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.automations (user_id);

-- Satu baris per automasi per bulan; menolak transaksi menghapus transaksinya tetapi baris ini
-- tetap ada, jadi bulan itu tidak dibuat ulang.
create table public.automation_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  automation_id uuid not null references public.automations on delete cascade,
  month date not null check (month = date_trunc('month', month)::date),
  transaction_id uuid references public.transactions on delete set null,
  created_at timestamptz not null default now(),
  unique (automation_id, month)
);
create index on public.automation_runs (user_id);
create index on public.automation_runs (transaction_id);
create index on public.automations (wallet_id);

alter table public.wallets enable row level security;
alter table public.transfers enable row level security;
alter table public.automations enable row level security;
alter table public.automation_runs enable row level security;
create policy "owner full access" on public.wallets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner full access" on public.transfers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner full access" on public.automations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "owner full access" on public.automation_runs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Saldo dihitung di database supaya tidak terkena batas 1000 baris API.
-- Hanya transaksi yang sudah disetujui dan tanggalnya sudah tiba yang dihitung.
create view public.wallet_balances with (security_invoker = true) as
select
  w.id,
  w.user_id,
  w.opening_balance
  + coalesce((
      select sum(case t.type when 'income' then t.amount else -t.amount end)
      from public.transactions t
      where t.status = 'posted'
        and t.occurred_on >= w.opening_date
        and t.occurred_on <= (now() at time zone 'Asia/Jakarta')::date
        and (t.wallet_id = w.id or (t.wallet_id is null and w.is_default))
    ), 0)
  + coalesce((
      select sum(x.amount) from public.transfers x
      where x.to_wallet = w.id and x.occurred_on >= w.opening_date
        and x.occurred_on <= (now() at time zone 'Asia/Jakarta')::date
    ), 0)
  - coalesce((
      select sum(x.amount) from public.transfers x
      where x.from_wallet = w.id and x.occurred_on >= w.opening_date
        and x.occurred_on <= (now() at time zone 'Asia/Jakarta')::date
    ), 0) as balance
from public.wallets w;
