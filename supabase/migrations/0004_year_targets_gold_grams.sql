-- Target tahunan (emas dalam gram, total tabungan) dan pencatatan gram emas.

-- Gram yang dimiliki per tabungan (dipakai untuk emas) dan gram per setoran/penarikan.
alter table public.goals add column grams numeric(10, 3) check (grams >= 0);
alter table public.savings_entries add column grams numeric(10, 3) check (grams <> 0);

create table public.year_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  year int not null check (year between 2000 and 2100),
  gold_grams numeric(10, 3) check (gold_grams > 0),
  savings_amount bigint check (savings_amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, year)
);

alter table public.year_targets enable row level security;
create policy "owner full access" on public.year_targets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
