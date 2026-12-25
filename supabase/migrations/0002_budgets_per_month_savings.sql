-- Budget per bulan per kategori, serta tabungan/investasi dengan jenis dan riwayat setoran.

-- 1) Budget: batas kini berlaku per bulan.
alter table public.budgets add column month date;
update public.budgets set month = date_trunc('month', created_at)::date where month is null;
alter table public.budgets alter column month set not null;
alter table public.budgets add constraint budgets_month_is_first_day check (month = date_trunc('month', month)::date);
alter table public.budgets drop constraint if exists budgets_user_id_category_key;
alter table public.budgets add constraint budgets_user_month_category_key unique (user_id, month, category);

-- 2) Tabungan & investasi: jenis, target opsional, nilai sekarang (untuk emas/saham yang harganya berubah).
alter table public.goals add column kind text not null default 'lainnya'
  check (kind in ('dana_darurat', 'emas', 'saham', 'reksadana', 'deposito', 'lainnya'));
alter table public.goals add column current_value bigint check (current_value >= 0);
alter table public.goals alter column target_amount drop not null;

-- 3) Riwayat setoran (+) dan penarikan (−) per tabungan.
create table public.savings_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid not null references public.goals on delete cascade,
  amount bigint not null check (amount <> 0),
  occurred_on date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);
create index on public.savings_entries (user_id, occurred_on desc);
create index on public.savings_entries (goal_id);

alter table public.savings_entries enable row level security;
create policy "owner full access" on public.savings_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
